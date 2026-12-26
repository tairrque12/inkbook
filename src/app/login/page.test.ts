import { describe, expect, it } from "vitest";
import { metadata } from "./page";
import { CANONICAL_ORIGIN } from "@/lib/seo";

describe("/login metadata", () => {
  it("sets a self-canonical on the www origin and noindexes the utility page", () => {
    expect(metadata.alternates?.canonical).toBe(`${CANONICAL_ORIGIN}/login`);
    expect(new URL(String(metadata.alternates?.canonical)).origin).toBe(
      "https://www.ink-book.com"
    );
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });
});
