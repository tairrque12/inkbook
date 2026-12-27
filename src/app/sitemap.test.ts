import { describe, expect, it } from "vitest";
import sitemap, { revalidate } from "./sitemap";

describe("sitemap.ts", () => {
  it("revalidates hourly so newly public artists are not frozen at build", () => {
    expect(revalidate).toBe(3600);
  });

  it("returns canonical www.ink-book.com URLs for static routes and mock artists", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toEqual(
      expect.arrayContaining([
        "https://www.ink-book.com/",
        "https://www.ink-book.com/artists",
        "https://www.ink-book.com/tattoo-booking-software",
        "https://www.ink-book.com/pricing",
        "https://www.ink-book.com/compare",
        "https://www.ink-book.com/miguel",
      ])
    );
    expect(urls).not.toContain("https://www.ink-book.com/login");
    expect(urls).not.toContain("https://www.ink-book.com/signup");
    expect(
      urls.every((u) => {
        try {
          return new URL(u).origin === "https://www.ink-book.com";
        } catch {
          return false;
        }
      })
    ).toBe(true);
  });
});
