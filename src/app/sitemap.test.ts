import { describe, expect, it } from "vitest";
import sitemap, { dynamic } from "./sitemap";

describe("sitemap.ts", () => {
  it("is generated at request time so newly public artists are not frozen at build", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("returns canonical ink-book.com URLs for static routes and mock artists", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toEqual(
      expect.arrayContaining([
        "https://ink-book.com/",
        "https://ink-book.com/artists",
        "https://ink-book.com/tattoo-booking-software",
        "https://ink-book.com/signup",
        "https://ink-book.com/miguel",
      ])
    );
    expect(
      urls.every((u) => {
        try {
          return new URL(u).origin === "https://ink-book.com";
        } catch {
          return false;
        }
      })
    ).toBe(true);
  });
});
