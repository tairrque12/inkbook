import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/mock-artists", async () => {
  const actual = await vi.importActual<typeof import("@/lib/mock-artists")>(
    "@/lib/mock-artists"
  );
  return {
    ...actual,
  };
});

describe("generateMetadata ([slug]/page)", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("returns miguel mock metadata with portfolio openGraph image", async () => {
    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "miguel" }),
    });

    expect(meta.title).toBe("Miguel — Austin, TX Tattoo Artist | InkBook");
    expect(meta.openGraph).toMatchObject({ type: "profile" });
    const images = meta.openGraph?.images;
    const firstImage = Array.isArray(images) ? images[0] : images;
    expect(firstImage).toMatchObject({
      url: "/portfolio/MiguelTat1.JPEG",
    });
  });

  it("returns website fallback for unknown slug without throwing", async () => {
    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "definitely-missing-artist" }),
    });

    expect(meta.title).toBe("Artist not found | InkBook");
    expect(meta.openGraph).toMatchObject({ type: "website" });
  });

  it("returns DB artist metadata when Supabase has a row", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";

    const { createClient } = await import("@supabase/supabase-js");
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                slug: "ada-ink",
                name: "Ada Ink",
                location: "austin, tx",
                bio: "DB-backed artist bio for metadata.",
                styles: ["Fine Line"],
                instagram: "",
                portfolio: [
                  { imageUrl: "https://cdn.example.com/ada-hero.jpg" },
                ],
                pricing: [],
                available_dates: [],
              },
              error: null,
            }),
          }),
        }),
      }),
    } as never);

    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "ada-ink" }),
    });

    expect(meta.title).toBe("Ada Ink — Austin, TX Tattoo Artist | InkBook");
    expect(meta.description).toMatch(/DB-backed artist bio/);
    expect(meta.openGraph).toMatchObject({
      type: "profile",
      images: [{ url: "https://cdn.example.com/ada-hero.jpg" }],
    });
  });
});
