import { CANONICAL_ORIGIN } from "@/lib/seo";

/** Origin for links inside emails. Never derived from request headers. */
export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL || CANONICAL_ORIGIN).replace(/\/+$/, "");
}
