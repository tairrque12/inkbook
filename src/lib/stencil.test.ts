import { existsSync } from "fs";
import { describe, expect, it } from "vitest";
import { ARTISTS } from "./mock-artists";
import { STENCIL_INK, cutout, readyStencil, traceStencil } from "./stencil";

const W = 40;
function photo(ink: number, paper: number, alpha = 255) {
  const px = new Uint8ClampedArray(W * W * 4);
  for (let i = 0; i < W * W; i++) {
    const v = i % W === 20 ? ink : paper;
    px.set([v, v, v, alpha], i * 4);
  }
  return px;
}
const alphaAt = (px: Uint8ClampedArray, x: number) => px[(20 * W + x) * 4 + 3];

describe("stencils", () => {
  it("ships a stencil for every built-in portfolio piece", () => {
    for (const artist of ARTISTS) {
      for (const piece of artist.portfolio) {
        const src = readyStencil(piece.imageUrl);
        if (src) expect(existsSync(`public${src}`), src).toBe(true);
      }
    }
    expect(readyStencil("/portfolio/MiguelTat1.JPEG")).toBe("/stencils/MiguelTat1.webp");
    expect(readyStencil("https://x.test/portfolio/a.JPEG")).toBeNull();
  });

  it("offers cut-outs only for files that exist", () => {
    const srcs = ARTISTS[0].portfolio.flatMap((p) => cutout(p.imageUrl) ?? []);
    expect(srcs).toHaveLength(5);
    for (const src of srcs) expect(existsSync(`public${src}`), src).toBe(true);
    expect(cutout("https://x.test/a.jpg")).toBeNull();
  });

  it("keeps lines and drops flat tone, even in a dim photo", () => {
    for (const src of [photo(0, 255), photo(40, 90)]) {
      const out = traceStencil(src, W, W);
      expect(alphaAt(out, 20)).toBeGreaterThan(200);
      expect(alphaAt(out, 5)).toBe(0);
      expect([...out.slice(0, 3)]).toEqual([...STENCIL_INK]);
    }
  });

  it("treats transparency as white paper", () => {
    expect(traceStencil(photo(0, 0, 0), W, W).every((v, i) => i % 4 !== 3 || v === 0)).toBe(true);
  });
});
