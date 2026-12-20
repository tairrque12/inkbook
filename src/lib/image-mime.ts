/** MIME types accepted for portfolio uploads. */
export const PORTFOLIO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type PortfolioMimeType = (typeof PORTFOLIO_MIME_TYPES)[number];

const EXT_BY_MIME: Record<PortfolioMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Derive a safe file extension from a validated MIME type (never from the filename). */
export function extensionForMime(mime: string): string | null {
  if (mime in EXT_BY_MIME) return EXT_BY_MIME[mime as PortfolioMimeType];
  return null;
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((b, i) => bytes[i] === b);
}

/**
 * Verify magic bytes match the declared MIME type.
 * JPEG: FF D8 FF
 * PNG:  89 50 4E 47 0D 0A 1A 0A
 * WebP: RIFF....WEBP
 */
export function magicBytesMatchMime(bytes: Uint8Array, mime: string): boolean {
  switch (mime) {
    case "image/jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp": {
      if (bytes.length < 12) return false;
      const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
      const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      return riff === "RIFF" && webp === "WEBP";
    }
    default:
      return false;
  }
}

export function isPortfolioMime(mime: string): mime is PortfolioMimeType {
  return (PORTFOLIO_MIME_TYPES as readonly string[]).includes(mime);
}
