import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { getArtist, type ArtistProfile, type PricingTier, type PortfolioItem } from "@/lib/mock-artists";
import { buildArtistMetadata } from "@/lib/artist-metadata";
import {
  buildArtistProfileJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";
import { ArtistProfileShell } from "./ArtistProfileShell";
import "./storefront.css";

export const dynamic = "force-dynamic";

async function getArtistProfile(slug: string): Promise<ArtistProfile | undefined> {
  // Try Supabase first
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data } = await db.from("artists").select("*").eq("slug", slug).single();
    if (data) {
      return {
        slug: data.slug,
        id: typeof data.id === "string" ? data.id : undefined,
        name: data.name,
        location: data.location || "",
        bio: data.bio || "",
        styles: data.styles || [],
        instagram: data.instagram || "",
        portfolio: (data.portfolio ?? []).map(
          (item: Omit<PortfolioItem, "id"> & { id?: string }, idx: number) => ({
            ...item,
            id: item.id ?? `db-${idx}`,
          })
        ),
        pricing: data.pricing && (data.pricing as PricingTier[]).length > 0
          ? (data.pricing as PricingTier[])
          : undefined,
        availableDates: data.available_dates ?? [],
      };
    }
  }
  // Fall back to mock data (includes Miguel demo pricing + open dates)
  return getArtist(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const artist = await getArtistProfile(slug);
    return buildArtistMetadata(artist);
  } catch {
    return buildArtistMetadata(undefined);
  }
}

export default async function ArtistPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const artist = await getArtistProfile(slug);

  if (!artist) notFound();

  const jsonLd = serializeJsonLd(buildArtistProfileJsonLd(artist));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ArtistProfileShell artist={artist} />
    </>
  );
}
