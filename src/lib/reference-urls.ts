import { safeHttpsUrl } from "@/lib/escape-html";

const CONSULTATION_REFS_MARKER = "/storage/v1/object/public/portfolio/consultation-refs/";

/**
 * Validate a consultation reference URL.
 * Must be https and point at our Supabase portfolio consultation-refs prefix
 * (or the configured SUPABASE_URL host + that path). Rejects SSRF / javascript: / arbitrary hosts.
 */
export function isValidConsultationReferenceUrl(value: unknown): value is string {
  const https = safeHttpsUrl(value);
  if (!https) return false;

  let url: URL;
  try {
    url = new URL(https);
  } catch {
    return false;
  }

  // Path must start with consultation-refs under the public portfolio bucket
  // (startsWith — not includes — so /evil/.../consultation-refs/ cannot spoof)
  if (
    !url.pathname.startsWith(
      "/storage/v1/object/public/portfolio/consultation-refs/"
    )
  ) {
    return false;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  if (supabaseUrl) {
    try {
      const expectedHost = new URL(supabaseUrl).host.toLowerCase();
      if (url.host.toLowerCase() !== expectedHost) return false;
    } catch {
      return false;
    }
  } else {
    // Without SUPABASE_URL (tests/dev), still require the Storage public path marker
    if (!https.includes(CONSULTATION_REFS_MARKER)) return false;
  }

  return true;
}

export function validateReferenceUrls(urls: unknown): string[] | { error: string } {
  if (urls == null) return [];
  if (!Array.isArray(urls)) {
    return { error: "referenceUrls must be an array" };
  }
  if (urls.length > 3) {
    return { error: "Maximum 3 reference images allowed." };
  }
  const out: string[] = [];
  for (const item of urls) {
    if (!isValidConsultationReferenceUrl(item)) {
      return { error: "Invalid reference image URL" };
    }
    out.push(item);
  }
  return out;
}

export interface PinnedReferencePayload {
  title: string;
  imageUrl: string;
}

/**
 * Allow https: URLs or same-origin relative paths that start with a single `/`.
 * Rejects protocol-relative `//evil.com/...` bypasses.
 */
export function safePinnedImageHref(imageUrl: string): string | null {
  const trimmed = imageUrl.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;
  return (
    safeHttpsUrl(trimmed) ??
    (trimmed.startsWith("/") && !trimmed.startsWith("//") ? trimmed : null)
  );
}

export function parsePinnedReference(
  value: unknown
): PinnedReferencePayload | null | { error: string } {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    return { error: "pinnedReference must be an object" };
  }
  const raw = value as { title?: unknown; imageUrl?: unknown };
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const imageUrl = typeof raw.imageUrl === "string" ? raw.imageUrl.trim() : "";
  if (!title || !imageUrl) {
    return { error: "pinnedReference requires title and imageUrl" };
  }
  const safe = safePinnedImageHref(imageUrl);
  if (!safe) {
    return { error: "pinnedReference imageUrl must be a safe URL" };
  }
  return { title: title.slice(0, 200), imageUrl: safe };
}
