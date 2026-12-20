import { beforeEach, describe, expect, it, vi } from "vitest";

const fromMock = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: fromMock,
  })),
}));

vi.mock("@/lib/mock-artists", () => ({
  ARTISTS: [
    {
      slug: "miguel",
      name: "Miguel",
      location: "Austin, TX",
      styles: ["Realism"],
      bio: "Realism specialist",
      portfolio: [
        { id: "p1", imageUrl: "/portfolio/MiguelTat1.JPEG" },
        { id: "p2", imageUrl: "/portfolio/MiguelTat2.JPEG" },
      ],
    },
    {
      slug: "no-photos",
      name: "No Photos",
      location: "indio, ca",
      styles: ["Fine Line"],
      bio: "",
      portfolio: [],
    },
  ],
}));

describe("GET /api/artists", () => {
  beforeEach(() => {
    vi.resetModules();
    fromMock.mockReset();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  async function loadRoute() {
    return import("./route");
  }

  it("returns mock artists with thumbnail + portfolioCount when DB is unavailable", async () => {
    const { GET } = await loadRoute();
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toEqual([
      {
        slug: "miguel",
        name: "Miguel",
        location: "Austin, TX",
        styles: ["Realism"],
        bio: "Realism specialist",
        thumbnail: "/portfolio/MiguelTat1.JPEG",
        portfolioCount: 2,
      },
      {
        slug: "no-photos",
        name: "No Photos",
        location: "indio, ca",
        styles: ["Fine Line"],
        bio: "",
        thumbnail: null,
        portfolioCount: 0,
      },
    ]);
  });

  it("merges DB artists (with portfolio) and skips mock duplicates by slug", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";

    const eq = vi.fn().mockResolvedValue({
      data: [
        {
          slug: "miguel",
          name: "Miguel DB",
          location: "Austin, TX",
          styles: ["Portrait"],
          bio: "From DB",
          portfolio: [{ imageUrl: "https://cdn.example/db.jpg" }],
        },
        {
          slug: "juan",
          name: "Juan",
          location: "bordeaux",
          styles: ["Traditional"],
          bio: "",
          portfolio: [],
        },
      ],
      error: null,
    });
    const select = vi.fn(() => ({ eq }));
    fromMock.mockReturnValue({ select });

    const { GET } = await loadRoute();
    const res = await GET();
    const body = await res.json();

    expect(select).toHaveBeenCalledWith(
      "slug, name, location, styles, bio, portfolio"
    );
    expect(eq).toHaveBeenCalledWith("onboarding_complete", true);

    expect(body).toEqual([
      {
        slug: "miguel",
        name: "Miguel DB",
        location: "Austin, TX",
        styles: ["Portrait"],
        bio: "From DB",
        thumbnail: "https://cdn.example/db.jpg",
        portfolioCount: 1,
      },
      {
        slug: "juan",
        name: "Juan",
        location: "bordeaux",
        styles: ["Traditional"],
        bio: "",
        thumbnail: null,
        portfolioCount: 0,
      },
      {
        slug: "no-photos",
        name: "No Photos",
        location: "indio, ca",
        styles: ["Fine Line"],
        bio: "",
        thumbnail: null,
        portfolioCount: 0,
      },
    ]);
  });
});
