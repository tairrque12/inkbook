import { describe, it, expect } from "vitest";
import {
  extensionForMime,
  magicBytesMatchMime,
  isPortfolioMime,
  PORTFOLIO_MIME_TYPES,
} from "./image-mime";

describe("image-mime", () => {
  describe("extensionForMime", () => {
    it("maps jpeg/png/webp to safe extensions", () => {
      expect(extensionForMime("image/jpeg")).toBe("jpg");
      expect(extensionForMime("image/png")).toBe("png");
      expect(extensionForMime("image/webp")).toBe("webp");
    });

    it("rejects unknown MIME types", () => {
      expect(extensionForMime("image/gif")).toBeNull();
      expect(extensionForMime("application/octet-stream")).toBeNull();
    });
  });

  describe("magicBytesMatchMime", () => {
    it("accepts JPEG SOI marker", () => {
      const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      expect(magicBytesMatchMime(bytes, "image/jpeg")).toBe(true);
    });

    it("accepts PNG signature", () => {
      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
      expect(magicBytesMatchMime(bytes, "image/png")).toBe(true);
    });

    it("accepts WebP RIFF/WEBP header", () => {
      const header = new TextEncoder().encode("RIFF....WEBP");
      expect(magicBytesMatchMime(header, "image/webp")).toBe(true);
    });

    it("rejects mismatched or truncated payloads", () => {
      const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect(magicBytesMatchMime(png, "image/jpeg")).toBe(false);
      expect(magicBytesMatchMime(new Uint8Array([0xff, 0xd8]), "image/jpeg")).toBe(false);
      expect(magicBytesMatchMime(new Uint8Array([0x00]), "image/png")).toBe(false);
      expect(magicBytesMatchMime(new TextEncoder().encode("RIFF....JPEG"), "image/webp")).toBe(false);
      expect(magicBytesMatchMime(new Uint8Array(4), "image/gif")).toBe(false);
    });
  });

  describe("isPortfolioMime", () => {
    it("allows only the portfolio allowlist", () => {
      for (const mime of PORTFOLIO_MIME_TYPES) {
        expect(isPortfolioMime(mime)).toBe(true);
      }
      expect(isPortfolioMime("image/gif")).toBe(false);
    });
  });
});
