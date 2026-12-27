import { describe, expect, it } from "vitest";
import { metadata } from "./page";
import { CANONICAL_ORIGIN } from "@/lib/seo";

describe("/signup metadata", () => {
  it("sets a self-canonical on the www origin and stays out of search", () => {
    expect(metadata.alternates?.canonical).toBe(`${CANONICAL_ORIGIN}/signup`);
    expect(new URL(String(metadata.alternates?.canonical)).origin).toBe(
      "https://www.ink-book.com"
    );
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
  });
});
