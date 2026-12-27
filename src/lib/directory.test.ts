import { afterEach, describe, expect, it, vi } from "vitest";
import { hasPublishedWork, listDirectoryArtists } from "./directory";

describe("artist directory", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("only counts pieces with a picture", () => {
    expect(hasPublishedWork([])).toBe(false);
    expect(hasPublishedWork(null)).toBe(false);
    expect(hasPublishedWork([{ imageUrl: "https://cdn.example/a.jpg" }])).toBe(true);
  });

  it("falls back to the built-in artists without a database", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const artists = await listDirectoryArtists();
    expect(artists.map((a) => a.slug)).toContain("miguel");
    expect(artists.every((a) => a.portfolioCount > 0)).toBe(true);
  });
});
