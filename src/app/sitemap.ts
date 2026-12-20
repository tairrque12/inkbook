import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";

// Next.js caches sitemap handlers by default. Force request-time generation
// so newly onboarded public artists appear without waiting for a redeploy.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemapEntries();
}
