import type { Metadata, MetadataRoute } from "next";
import { listDirectoryArtists } from "./directory";

export const CANONICAL_ORIGIN = "https://www.ink-book.com";

export const SHARE_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "InkBook: tattoo booking, out of the DMs",
};

export const STATIC_SITEMAP_ROUTES = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/artists", changeFrequency: "daily" as const, priority: 0.9 },
  {
    path: "/tattoo-booking-software",
    changeFrequency: "weekly" as const,
    priority: 0.95,
  },
  { path: "/pricing", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/compare", changeFrequency: "monthly" as const, priority: 0.8 },
] as const;

/**
 * Private pages are not listed here: they send `noindex` (next.config.mjs), and a
 * crawler that isn't allowed to open a page never sees that.
 */
export const ROBOTS_DISALLOW = ["/api"] as const;

function isValidSlug(slug: unknown): slug is string {
  if (typeof slug !== "string") return false;
  const trimmed = slug.trim();
  if (!trimmed) return false;
  // Reject path-like or absolute URLs masquerading as slugs
  if (trimmed.includes("/") || trimmed.includes("?") || trimmed.includes("#")) {
    return false;
  }
  return true;
}

/**
 * Artist pages worth a search result: set up, with at least one piece.
 * Never throws, so a build without a database still gets the built-in artists.
 */
export async function listPublicArtistSlugs(): Promise<string[]> {
  const slugs = (await listDirectoryArtists()).map((a) => a.slug).filter(isValidSlug).map((slug) => slug.trim());
  return [...new Set(slugs)].sort();
}

/** Title, description, canonical and share cards for a public page. */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  // Next.js writes the root canonical without a trailing slash.
  const url = path === "/" ? CANONICAL_ORIGIN : `${CANONICAL_ORIGIN}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: "InkBook", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE.url] },
  };
}

export function buildRobots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...ROBOTS_DISALLOW],
    },
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
  };
}

export async function buildSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = STATIC_SITEMAP_ROUTES.map(
    (route) => ({
      url: `${CANONICAL_ORIGIN}${route.path === "/" ? "" : route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })
  );

  // Normalize homepage URL to include trailing path consistently as origin + /
  staticEntries[0] = {
    ...staticEntries[0],
    url: `${CANONICAL_ORIGIN}/`,
  };

  const artistSlugs = await listPublicArtistSlugs();
  const artistEntries: MetadataRoute.Sitemap = artistSlugs.map((slug) => ({
    url: `${CANONICAL_ORIGIN}/${slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];
  for (const entry of [...staticEntries, ...artistEntries]) {
    if (!entry.url || seen.has(entry.url)) continue;
    seen.add(entry.url);
    entries.push(entry);
  }
  return entries;
}
