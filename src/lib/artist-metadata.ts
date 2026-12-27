import type { Metadata } from "next";
import type { ArtistProfile } from "./mock-artists";
import { formatCityDisplay } from "./format-city";
import { hasPublishedWork } from "./directory";
import { CANONICAL_ORIGIN, SHARE_IMAGE } from "./seo";

const SITE_NAME = "InkBook";
const FALLBACK_DESCRIPTION =
  "Discover tattoo artists and book consultations on InkBook.";

function trimDescription(text: string, max = 160): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trimEnd()}…`;
}

function artistTitle(artist: ArtistProfile): string {
  const city = formatCityDisplay(artist.location);
  if (city) {
    return `${artist.name} — ${city} Tattoo Artist | ${SITE_NAME}`;
  }
  return `${artist.name} — Tattoo Artist | ${SITE_NAME}`;
}

function artistDescription(artist: ArtistProfile): string {
  if (artist.bio?.trim()) {
    return trimDescription(artist.bio);
  }

  const city = formatCityDisplay(artist.location);
  const styles = artist.styles?.filter(Boolean).join(", ");
  const parts = [
    artist.name,
    styles ? `${styles} tattoo artist` : "tattoo artist",
    city ? `in ${city}` : null,
  ].filter(Boolean);

  return trimDescription(parts.join(" — ") || FALLBACK_DESCRIPTION);
}

function heroImageUrl(artist: ArtistProfile): string | undefined {
  const url = artist.portfolio?.[0]?.imageUrl?.trim();
  if (!url) return undefined;
  // Accept absolute http(s) URLs or site-relative paths
  if (/^https?:\/\//i.test(url) || url.startsWith("/")) return url;
  return undefined;
}

/**
 * Pure metadata builder for artist storefront pages.
 * Unknown / missing artists return a safe website fallback (no throw).
 */
export function buildArtistMetadata(
  artist: ArtistProfile | null | undefined
): Metadata {
  if (!artist) {
    const title = `Artist not found | ${SITE_NAME}`;
    return {
      title,
      description: FALLBACK_DESCRIPTION,
      openGraph: {
        title,
        description: FALLBACK_DESCRIPTION,
        type: "website",
      },
    };
  }

  const title = artistTitle(artist);
  const description = artistDescription(artist);
  const image = heroImageUrl(artist);
  const canonical = `${CANONICAL_ORIGIN}/${artist.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      type: "profile",
      url: canonical,
      siteName: SITE_NAME,
      images: [image ? { url: image } : SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [image ?? SHARE_IMAGE.url] },
    // Nothing to show a searcher yet. Lifts by itself with the first photo.
    ...(hasPublishedWork(artist.portfolio) ? {} : { robots: { index: false, follow: true } }),
  };
}
