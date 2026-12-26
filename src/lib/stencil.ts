/** Photo → stencil linework, the way a thermal copier would trace it. */

export const STENCIL_INK = [20, 20, 20] as const;

/** Hand-masked stencils ship with the built-in portfolio; other artists' work is traced on demand. */
export function readyStencil(imageUrl: string): string | null {
  const match = /^\/portfolio\/([\w-]+)\.JPEG$/i.exec(imageUrl);
  return match ? `/stencils/${match[1]}.webp` : null;
}

/** In the order they stand in the line-up. */
const CUTOUTS = ["MiguelTat1", "MiguelTat6", "MiguelTat3", "9FinalVersion", "MiguelTat2"];

/** Pixel size of each cut-out, so the line-up holds its shape before the pictures arrive. */
export const CUTOUT_SIZES = [
  [278, 891],
  [488, 1383],
  [440, 1286],
  [446, 1450],
  [860, 1472],
] as const;

/** Sleeves cut out of their photo background, for pieces where the whole limb is in frame. */
export function cutout(imageUrl: string): string | null {
  const name = /^\/portfolio\/([\w-]+)\.JPEG$/i.exec(imageUrl)?.[1];
  return name && CUTOUTS.includes(name) ? `/cutouts/${name}.webp` : null;
}

export function cutoutOrder(src: string): number {
  return CUTOUTS.findIndex((name) => src.endsWith(`/${name}.webp`));
}

function gaussianKernel(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 2.5));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = v;
    sum += v;
  }
  return kernel.map((v) => v / sum);
}

function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const kernel = gaussianKernel(sigma);
  const radius = (kernel.length - 1) / 2;
  const pass = (from: Float32Array, horizontal: boolean) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) {
          const sx = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x;
          const sy = horizontal ? y : Math.min(h - 1, Math.max(0, y + k));
          sum += from[sy * w + sx] * kernel[k + radius];
        }
        to[y * w + x] = sum;
      }
    }
    return to;
  };
  return pass(pass(src, true), false);
}

/**
 * Difference of two blurs: dark lines and edges survive, flat tone drops out.
 * Returns RGBA pixels, near-black with the linework in the alpha channel.
 */
export function traceStencil(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const n = w * h;
  const grey = new Float32Array(n);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3] / 255;
    // Transparent artwork is traced as if it sat on white paper.
    const v = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a + 255 * (1 - a);
    grey[i] = v;
    histogram[Math.min(255, Math.round(v))]++;
  }

  // Stretch contrast between the 1st and 99th percentile so dim phone photos still trace.
  const cut = n * 0.01;
  let low = 0;
  let high = 255;
  for (let seen = 0; low < 255 && (seen += histogram[low]) <= cut; ) low++;
  for (let seen = 0; high > 0 && (seen += histogram[high]) <= cut; ) high--;
  const range = Math.max(1, high - low);
  for (let i = 0; i < n; i++) grey[i] = Math.min(1, Math.max(0, (grey[i] - low) / range));

  const sigma = Math.max(0.8, w / 520);
  const near = blur(grey, w, h, sigma);
  const far = blur(grey, w, h, sigma * 1.6);

  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    out[i * 4] = STENCIL_INK[0];
    out[i * 4 + 1] = STENCIL_INK[1];
    out[i * 4 + 2] = STENCIL_INK[2];
    out[i * 4 + 3] = Math.min(1, Math.max(0, (far[i] - near[i] - 0.012) * 55)) * 255;
  }
  return out;
}
