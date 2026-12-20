export const MAX_IMAGES = 3;
export const MAX_BYTES_PER_IMAGE = 10 * 1024 * 1024; // 10MB
/** Target compressed size before multipart upload (under typical serverless body limits). */
export const UPLOAD_TARGET_BYTES = 3.5 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Embed inline instead of attaching when total decoded size exceeds 10MB
export const INLINE_THRESHOLD_BYTES = 10 * 1024 * 1024;

export interface ImagePayload {
  name: string;
  type: string;
  data: string; // base64-encoded
}

/** True only for same-origin blob: preview URLs created by URL.createObjectURL. */
export function isBlobPreviewUrl(src: string): boolean {
  return blobPreviewSrc(src) !== undefined;
}

/** Returns the blob: preview URL only when it is safe to place in an img src. */
export function blobPreviewSrc(src: string): string | undefined {
  if (typeof src !== "string") return undefined;
  if (!src.startsWith("blob:")) return undefined;
  // Reject any meta-characters that could break out of an attribute context.
  if (/[\s<>"'`\\]/.test(src)) return undefined;
  return src;
}

export function validateImageFiles(
  files: { name: string; type: string; size: number }[]
): string | null {
  if (files.length > MAX_IMAGES) {
    return `Maximum ${MAX_IMAGES} images allowed.`;
  }
  for (const f of files) {
    if (!ACCEPTED_TYPES.includes(f.type)) {
      return `${f.name}: only JPEG, PNG, or WebP are accepted.`;
    }
    if (f.size > MAX_BYTES_PER_IMAGE) {
      return `${f.name}: images must be under 10MB.`;
    }
  }
  return null;
}

// base64 chars × 0.75 ≈ decoded bytes
export function shouldEmbedInline(images: ImagePayload[]): boolean {
  const totalDecoded = images.reduce((sum, img) => sum + img.data.length * 0.75, 0);
  return totalDecoded > INLINE_THRESHOLD_BYTES;
}

export function buildInlineImageHtml(images: ImagePayload[]): string {
  return images
    .map(
      (img, i) =>
        `<img src="data:${img.type};base64,${img.data}" ` +
        `alt="Reference image ${i + 1}" ` +
        `style="max-width:100%;display:block;margin-top:12px;" />`
    )
    .join("");
}

export function buildImageAttachments(
  images: ImagePayload[]
): { filename: string; content: Buffer }[] {
  return images.map((img) => ({
    filename: img.name,
    content: Buffer.from(img.data, "base64"),
  }));
}

/**
 * Client-side downscale/compress so phone photos under 10MB still fit
 * Vercel multipart request limits before hitting POST /api/contact/upload.
 * Falls back to the original file when Canvas is unavailable or compression fails.
 */
export async function compressImageForUpload(
  file: File,
  targetBytes: number = UPLOAD_TARGET_BYTES
): Promise<File> {
  if (file.size <= targetBytes) return file;
  if (typeof document === "undefined") return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  try {
    const maxEdge = 2048;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    let width = Math.max(1, Math.round(bitmap.width * scale));
    let height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    const preferJpeg = file.type !== "image/png";
    const outType = preferJpeg ? "image/jpeg" : "image/png";

    for (let quality = 0.82; quality >= 0.45; quality -= 0.12) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob(resolve, outType, preferJpeg ? quality : undefined)
      );
      if (blob && blob.size <= targetBytes) {
        const base = file.name.replace(/\.[^.]+$/, "") || "reference";
        const ext = outType === "image/png" ? "png" : "jpg";
        return new File([blob], `${base}.${ext}`, { type: outType, lastModified: Date.now() });
      }
      // Shrink further if still too large
      width = Math.max(1, Math.round(width * 0.85));
      height = Math.max(1, Math.round(height * 0.85));
    }

    return file;
  } finally {
    bitmap.close();
  }
}
