import { blobPreviewSrc } from "@/lib/image-utils";

/**
 * Allow only image URLs that are safe to place in an <img src> / next/image src.
 * Permits blob: object URLs, same-origin relative paths, and https: URLs.
 * Rejects javascript:, data:, http:, protocol-relative, and attribute-breaking strings.
 */
export function safeImageSrc(src: string | null | undefined): string | undefined {
  if (typeof src !== "string") return undefined;
  const value = src.trim();
  if (!value) return undefined;
  if (/[\s<>"'`\\]/.test(value)) return undefined;

  if (value.startsWith("blob:")) {
    return blobPreviewSrc(value);
  }

  if (value.startsWith("/") && !value.startsWith("//")) {
    if (value.includes(":")) return undefined;
    return value;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return undefined;
    if (url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
