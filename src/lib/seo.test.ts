import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fromMock = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: fromMock,
  })),
}));

import { createClient } from "@supabase/supabase-js";
import {
  buildRobots,
  buildSitemapEntries,
  CANONICAL_ORIGIN,
  listPublicArtistSlugs,
  ROBOTS_DISALLOW,
} from "./seo";

describe("seo helpers", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const createClientMock = vi.mocked(createClient);

  beforeEach(() => {
    fromMock.mockReset();
    createClientMock.mockClear();
    createClientMock.mockReturnValue({ from: fromMock } as never);
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  });

  it("exports CANONICAL_ORIGIN as the live www host", () => {
    expect(CANONICAL_ORIGIN).toBe("https://www.ink-book.com");
    expect(new URL(CANONICAL_ORIGIN).origin).toBe("https://www.ink-book.com");
  });

  it("buildRobots allows public routes, disallows private paths, and points sitemap at www.ink-book.com", () => {
    const robots = buildRobots();
    expect(robots.rules).toMatchObject({
      userAgent: "*",
      allow: "/",
      disallow: [...ROBOTS_DISALLOW],
    });
    expect(robots.sitemap).toBe(`${CANONICAL_ORIGIN}/sitemap.xml`);
    expect(new URL(String(robots.sitemap)).origin).toBe(
      "https://www.ink-book.com"
    );
    expect(ROBOTS_DISALLOW).toEqual([
      "/admin",
      "/dashboard",
      "/onboarding",
      "/api",
      "/welcome",
      "/request",
    ]);
  });

  it("listPublicArtistSlugs falls back to mock artists when Supabase env is absent", async () => {
    const slugs = await listPublicArtistSlugs();
    expect(slugs).toContain("miguel");
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("listPublicArtistSlugs merges DB slugs with mocks, dedupes, and drops invalid slugs", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";

    fromMock.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: [
            { slug: "ada-ink" },
            { slug: "miguel" },
            { slug: "" },
            { slug: "  " },
            { slug: "bad/slug" },
            { slug: null },
          ],
          error: null,
        }),
      }),
    });

    const slugs = await listPublicArtistSlugs();
    expect(slugs).toEqual(["ada-ink", "miguel"]);
  });

  it("listPublicArtistSlugs never throws when Supabase fails", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
    fromMock.mockImplementation(() => {
      throw new Error("network down");
    });

    await expect(listPublicArtistSlugs()).resolves.toContain("miguel");
  });

  it("buildSitemapEntries includes static public routes and artist profiles with canonical URLs", async () => {
    const entries = await buildSitemapEntries();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain(`${CANONICAL_ORIGIN}/`);
    expect(urls).toContain(`${CANONICAL_ORIGIN}/artists`);
    expect(urls).toContain(`${CANONICAL_ORIGIN}/tattoo-booking-software`);
    expect(urls).toContain(`${CANONICAL_ORIGIN}/signup`);
    expect(urls).not.toContain(`${CANONICAL_ORIGIN}/login`);
    expect(urls).toContain(`${CANONICAL_ORIGIN}/miguel`);
    expect(
      urls.every((u) => {
        try {
          return new URL(u).origin === "https://www.ink-book.com";
        } catch {
          return false;
        }
      })
    ).toBe(true);
    expect(CANONICAL_ORIGIN).toBe("https://www.ink-book.com");
    expect(new Set(urls).size).toBe(urls.length);
  });
});
