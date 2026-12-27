import { createClient } from "@supabase/supabase-js";
import { ARTISTS } from "./mock-artists";
import { getPortfolioThumbnailMeta } from "./portfolio-thumbnail";

export interface DirectoryArtist {
  slug: string;
  name: string;
  location: string;
  styles: string[];
  bio: string;
  thumbnail: string | null;
  portfolioCount: number;
}

type Row = {
  slug: string;
  name: string;
  location?: string | null;
  styles?: string[] | null;
  bio?: string | null;
  portfolio?: unknown;
};

function toDirectoryArtist(row: Row): DirectoryArtist {
  return {
    slug: row.slug,
    name: row.name,
    location: row.location ?? "",
    styles: row.styles ?? [],
    bio: row.bio ?? "",
    ...getPortfolioThumbnailMeta(row.portfolio),
  };
}

/** A page with no work on it yet stays reachable by link, but we don't send anyone to it. */
export function hasPublishedWork(portfolio: unknown): boolean {
  return getPortfolioThumbnailMeta(portfolio).portfolioCount > 0;
}

/**
 * Everyone the public directory and sitemap may show: set up, with at least one
 * piece. Built-in artists fill in when the database is missing or down.
 */
export async function listDirectoryArtists(): Promise<DirectoryArtist[]> {
  let fromDb: DirectoryArtist[] = [];
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    try {
      const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data } = await db
        .from("artists")
        .select("slug, name, location, styles, bio, portfolio")
        .eq("onboarding_complete", true);
      fromDb = ((data ?? []) as Row[]).map(toDirectoryArtist);
    } catch (err) {
      console.error("[inkbook] Could not load the artist directory:", err);
    }
  }
  const known = new Set(fromDb.map((a) => a.slug));
  return [...fromDb, ...ARTISTS.filter((a) => !known.has(a.slug)).map(toDirectoryArtist)].filter(
    (a) => a.portfolioCount > 0
  );
}
