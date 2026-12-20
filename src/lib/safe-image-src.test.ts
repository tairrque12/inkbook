import { describe, expect, it } from "vitest";
import { safeImageSrc } from "./safe-image-src";

describe("safeImageSrc", () => {
  it("allows blob:, relative /, and https: image URLs", () => {
    expect(safeImageSrc("blob:http://localhost:3000/abc-123")).toBe(
      "blob:http://localhost:3000/abc-123"
    );
    expect(safeImageSrc("/portfolio/a.jpg")).toBe("/portfolio/a.jpg");
    expect(safeImageSrc("https://cdn.example/ref.webp")).toBe(
      "https://cdn.example/ref.webp"
    );
  });

  it("rejects javascript:, data:, http:, protocol-relative, and broken attributes", () => {
    expect(safeImageSrc("javascript:alert(1)")).toBeUndefined();
    expect(safeImageSrc("data:image/svg+xml,<svg onload=alert(1)>")).toBeUndefined();
    expect(safeImageSrc("http://evil.example/x.jpg")).toBeUndefined();
    expect(safeImageSrc("//evil.example/x.jpg")).toBeUndefined();
    expect(safeImageSrc('https://cdn.example/x.jpg" onerror="alert(1)')).toBeUndefined();
    expect(safeImageSrc("/\\evil")).toBeUndefined();
    expect(safeImageSrc("")).toBeUndefined();
    expect(safeImageSrc(null)).toBeUndefined();
  });
});
