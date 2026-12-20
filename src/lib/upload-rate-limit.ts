/**
 * Best-effort in-memory rate limit for anonymous consultation reference uploads.
 * Serverless instances do not share this map; the per-artist storage cap is the
 * durable bound. This still slows a single client hammering one instance.
 */

export const UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000;
export const UPLOAD_RATE_MAX = 30;
/** Durable cap so anonymous uploads cannot unbounded-fill the shared portfolio bucket. */
export const MAX_CONSULTATION_REFS_PER_ARTIST = 300;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function clientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function allowUpload(key: string, now = Date.now()): boolean {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + UPLOAD_RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= UPLOAD_RATE_MAX) return false;
  existing.count += 1;
  return true;
}

export function resetUploadRateLimitForTests(): void {
  buckets.clear();
}
