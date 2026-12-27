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
  pageMetadata,
  ROBOTS_DISALLOW,
} from "./seo";

const piece = { imageUrl: "https://cdn.example/one.jpg" };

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
    // Private pages say noindex; blocking them here would hide that from crawlers.
    expect(ROBOTS_DISALLOW).toEqual(["/api"]);
  });

  it("listPublicArtistSlugs falls back to mock artists when Supabase env is absent", async () => {
    const slugs = await listPublicArtistSlugs();
    expect(slugs).toContain("miguel");
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("listPublicArtistSlugs keeps artists with work, dedupes, and drops empty pages and invalid slugs", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";

    fromMock.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data: [
            { slug: "ada-ink", portfolio: [piece] },
            { slug: "miguel", portfolio: [piece] },
            { slug: "no-work-yet", portfolio: [] },
            { slug: "never-uploaded", portfolio: null },
            { slug: "", portfolio: [piece] },
            { slug: "  ", portfolio: [piece] },
            { slug: "bad/slug", portfolio: [piece] },
            { slug: null, portfolio: [piece] },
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
    expect(urls).toContain(`${CANONICAL_ORIGIN}/pricing`);
    expect(urls).toContain(`${CANONICAL_ORIGIN}/compare`);
    expect(urls).not.toContain(`${CANONICAL_ORIGIN}/signup`);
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

  it("pageMetadata fills in canonical, Open Graph and Twitter for a page", () => {
    const meta = pageMetadata({ title: "T", description: "D", path: "/pricing" });
    const url = `${CANONICAL_ORIGIN}/pricing`;
    expect(meta.alternates?.canonical).toBe(url);
    expect(meta.openGraph).toMatchObject({ title: "T", description: "D", url, type: "website", images: [{ url: "/og.png" }] });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: "T", description: "D", images: ["/og.png"] });
    expect(pageMetadata({ title: "T", description: "D", path: "/" }).alternates?.canonical).toBe(CANONICAL_ORIGIN);
  });
});
