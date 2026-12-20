import { describe, it, expect, afterEach } from "vitest";
import {
  isValidConsultationReferenceUrl,
  validateReferenceUrls,
  parsePinnedReference,
  safePinnedImageHref,
} from "./reference-urls";

const GOOD =
  "https://example.supabase.co/storage/v1/object/public/portfolio/consultation-refs/miguel/abc.jpg";

describe("isValidConsultationReferenceUrl", () => {
  afterEach(() => {
    delete process.env.SUPABASE_URL;
  });

  it("accepts https Supabase consultation-refs URLs", () => {
    expect(isValidConsultationReferenceUrl(GOOD)).toBe(true);
  });

  it("rejects javascript and arbitrary hosts without marker", () => {
    expect(isValidConsultationReferenceUrl("javascript:alert(1)")).toBe(false);
    expect(isValidConsultationReferenceUrl("https://evil.test/x.jpg")).toBe(false);
  });

  it("rejects spoofed path prefixes that only include the marker mid-path", () => {
    expect(
      isValidConsultationReferenceUrl(
        "https://example.supabase.co/evil/storage/v1/object/public/portfolio/consultation-refs/foo.jpg"
      )
    ).toBe(false);
  });

  it("when SUPABASE_URL is set, rejects wrong host", () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    expect(isValidConsultationReferenceUrl(GOOD)).toBe(true);
    expect(
      isValidConsultationReferenceUrl(
        "https://attacker.example/storage/v1/object/public/portfolio/consultation-refs/miguel/x.jpg"
      )
    ).toBe(false);
  });
});

describe("safePinnedImageHref", () => {
  it("accepts single-slash relative paths and https URLs", () => {
    expect(safePinnedImageHref("/portfolio/a.jpg")).toBe("/portfolio/a.jpg");
    expect(safePinnedImageHref("https://cdn.example.com/a.jpg")).toBe(
      "https://cdn.example.com/a.jpg"
    );
  });

  it("rejects protocol-relative //evil.com URLs", () => {
    expect(safePinnedImageHref("//evil.com/x.jpg")).toBeNull();
    expect(safePinnedImageHref("//evil.com")).toBeNull();
  });
});

describe("validateReferenceUrls", () => {
  it("returns empty for null", () => {
    expect(validateReferenceUrls(null)).toEqual([]);
  });

  it("rejects non-array and oversize lists", () => {
    expect(validateReferenceUrls("x")).toEqual({
      error: "referenceUrls must be an array",
    });
    expect(validateReferenceUrls([GOOD, GOOD, GOOD, GOOD])).toEqual({
      error: "Maximum 3 reference images allowed.",
    });
  });

  it("rejects invalid URLs", () => {
    expect(validateReferenceUrls(["https://evil.test/a.jpg"])).toEqual({
      error: "Invalid reference image URL",
    });
  });
});

describe("parsePinnedReference", () => {
  it("accepts relative portfolio paths", () => {
    expect(
      parsePinnedReference({ title: "Lion", imageUrl: "/portfolio/a.jpg" })
    ).toEqual({ title: "Lion", imageUrl: "/portfolio/a.jpg" });
  });

  it("accepts https image URLs", () => {
    expect(
      parsePinnedReference({
        title: "Lion",
        imageUrl: "https://cdn.example.com/a.jpg",
      })
    ).toEqual({ title: "Lion", imageUrl: "https://cdn.example.com/a.jpg" });
  });

  it("rejects unsafe schemes", () => {
    expect(
      parsePinnedReference({ title: "X", imageUrl: "javascript:alert(1)" })
    ).toEqual({ error: "pinnedReference imageUrl must be a safe URL" });
  });

  it("rejects protocol-relative //evil.com imageUrl", () => {
    expect(
      parsePinnedReference({ title: "X", imageUrl: "//evil.com/x.jpg" })
    ).toEqual({ error: "pinnedReference imageUrl must be a safe URL" });
  });

  it("rejects non-objects and missing fields", () => {
    expect(parsePinnedReference("x")).toEqual({
      error: "pinnedReference must be an object",
    });
    expect(parsePinnedReference({ title: "", imageUrl: "/a.jpg" })).toEqual({
      error: "pinnedReference requires title and imageUrl",
    });
  });

  it("returns null for nullish", () => {
    expect(parsePinnedReference(null)).toBeNull();
  });
});

describe("validateReferenceUrls success", () => {
  it("returns validated urls", () => {
    expect(validateReferenceUrls([GOOD])).toEqual([GOOD]);
  });
});
