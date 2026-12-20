import { describe, expect, it, beforeEach } from "vitest";
import {
  allowUpload,
  clientIpFromHeaders,
  resetUploadRateLimitForTests,
  MAX_CONSULTATION_REFS_PER_ARTIST,
  UPLOAD_RATE_MAX,
  UPLOAD_RATE_WINDOW_MS,
} from "./upload-rate-limit";

describe("upload caps", () => {
  it("keeps a finite per-artist storage cap", () => {
    expect(MAX_CONSULTATION_REFS_PER_ARTIST).toBe(300);
  });
});

describe("clientIpFromHeaders", () => {
  it("uses the first x-forwarded-for hop", () => {
    const headers = {
      get: (name: string) =>
        name === "x-forwarded-for" ? "203.0.113.9, 10.0.0.1" : null,
    };
    expect(clientIpFromHeaders(headers)).toBe("203.0.113.9");
  });

  it("falls back to x-real-ip then unknown", () => {
    expect(
      clientIpFromHeaders({
        get: (name: string) => (name === "x-real-ip" ? "198.51.100.4" : null),
      })
    ).toBe("198.51.100.4");
    expect(clientIpFromHeaders({ get: () => null })).toBe("unknown");
  });
});

describe("allowUpload", () => {
  beforeEach(() => {
    resetUploadRateLimitForTests();
  });

  it("allows up to the window max then rejects", () => {
    const now = 1_000_000;
    for (let i = 0; i < UPLOAD_RATE_MAX; i++) {
      expect(allowUpload("ip:a", now)).toBe(true);
    }
    expect(allowUpload("ip:a", now)).toBe(false);
  });

  it("resets after the window and isolates keys", () => {
    const now = 1_000_000;
    for (let i = 0; i < UPLOAD_RATE_MAX; i++) {
      allowUpload("ip:a", now);
    }
    expect(allowUpload("ip:b", now)).toBe(true);
    expect(allowUpload("ip:a", now + UPLOAD_RATE_WINDOW_MS)).toBe(true);
  });
});
