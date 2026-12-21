import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ARTISTS } from "@/lib/mock-artists";
import { getPortfolioThumbnailMeta } from "@/lib/portfolio-thumbnail";
import { withApiMetrics } from "@/lib/posthog-metrics";

type ArtistListItem = {
  slug: string;
  name: string;
  location: string;
  styles: string[];
  bio: string;
  thumbnail: string | null;
  portfolioCount: number;
};

function getAdminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function toListItem(artist: {
  slug: string;
  name: string;
  location: string;
  styles: string[];
  bio: string;
  portfolio?: unknown;
}): ArtistListItem {
  const { thumbnail, portfolioCount } = getPortfolioThumbnailMeta(
    artist.portfolio
  );
  return {
    slug: artist.slug,
    name: artist.name,
    location: artist.location,
    styles: artist.styles,
    bio: artist.bio,
    thumbnail,
    portfolioCount,
  };
}

export const GET = withApiMetrics("/api/artists", async () => {
  const db = getAdminClient();

  let dbArtists: ArtistListItem[] = [];
  if (db) {
    const { data } = await db
      .from("artists")
      .select("slug, name, location, styles, bio, portfolio")
      .eq("onboarding_complete", true);
    dbArtists = (data ?? []).map((row) =>
      toListItem({
        slug: row.slug,
        name: row.name,
        location: row.location ?? "",
        styles: row.styles ?? [],
        bio: row.bio ?? "",
        portfolio: row.portfolio,
      })
    );
  }

  const dbSlugs = new Set(dbArtists.map((a) => a.slug));
  const mockArtists = ARTISTS.filter((a) => !dbSlugs.has(a.slug)).map((a) =>
    toListItem(a)
  );

  return NextResponse.json([...dbArtists, ...mockArtists]);
});
