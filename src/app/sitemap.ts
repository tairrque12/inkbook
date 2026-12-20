import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";

// Next.js caches sitemap handlers by default. Revalidate hourly so newly
// onboarded public artists appear without waiting for a redeploy, and a
// build without Supabase env vars does not freeze the mock fallback.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemapEntries();
}
