import { cookies } from "next/headers";
import { verifySessionToken } from "@/lib/admin-auth";

export const SESSION_COOKIE = "inkbook-session";

/** Alphanumeric + hyphen booking slugs (lowercase). */
export function isValidArtistSlug(slug: string): boolean {
  return /^[a-z0-9-]+$/.test(slug);
}

/** True when the request has a valid inkbook-session-<slug> cookie for this slug. */
export async function isArtistAuthenticated(slug: string): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(`${SESSION_COOKIE}-${slug}`)?.value ?? "";
  return verifySessionToken(token, slug);
}
