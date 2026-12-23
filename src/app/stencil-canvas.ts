import { traceStencil } from "@/lib/stencil";

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Needed to read pixels from storage URLs; harmless for blob: and same-origin.
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't open that image"));
    img.src = src;
  });
}

/** Trace an image in the browser. Nothing is uploaded. */
export async function stencilCanvas(src: string, maxSide = 720): Promise<HTMLCanvasElement> {
  const img = await loadImage(src);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't draw images");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixels.data.set(traceStencil(pixels.data, canvas.width, canvas.height));
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
