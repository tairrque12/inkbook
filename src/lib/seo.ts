import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { ARTISTS } from "./mock-artists";

export const CANONICAL_ORIGIN = "https://www.ink-book.com";

export const STATIC_SITEMAP_ROUTES = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/artists", changeFrequency: "daily" as const, priority: 0.9 },
  {
    path: "/tattoo-booking-software",
    changeFrequency: "weekly" as const,
    priority: 0.95,
  },
  { path: "/signup", changeFrequency: "monthly" as const, priority: 0.8 },
] as const;

export const ROBOTS_DISALLOW = [
  "/admin",
  "/dashboard",
  "/onboarding",
  "/api",
  "/welcome",
  "/request",
] as const;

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
 * Live public artist slugs for the sitemap.
 * Matches /artists and /[slug] offline behavior: Supabase when configured,
 * otherwise mock artists — never throws during build/CI.
 */
export async function listPublicArtistSlugs(): Promise<string[]> {
  const slugs = new Set<string>();

  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && key) {
      const db = createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data } = await db
        .from("artists")
        .select("slug")
        .eq("onboarding_complete", true);
      for (const row of data ?? []) {
        if (isValidSlug(row?.slug)) {
          slugs.add(row.slug.trim());
        }
      }
    }
  } catch {
    // Offline / CI / misconfigured env — fall through to mocks
  }

  for (const artist of ARTISTS) {
    if (isValidSlug(artist.slug)) {
      slugs.add(artist.slug.trim());
    }
  }

  return [...slugs].sort();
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
