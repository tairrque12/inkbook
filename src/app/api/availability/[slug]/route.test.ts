import { beforeEach, describe, expect, it, vi } from "vitest";

const listAvailable = vi.fn();

vi.mock("@/lib/mock-artists", () => ({
  getArtist: (slug: string) => (slug === "miguel" ? { slug: "miguel" } : undefined),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({})),
}));

vi.mock("@/services/slot-service", () => ({
  SlotService: class {
    listAvailable = listAvailable;
  },
}));

describe("GET /api/availability/[slug]", () => {
  beforeEach(() => {
    vi.resetModules();
    listAvailable.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
  });

  it("returns live:true with admin-written slots (including empty)", async () => {
    listAvailable.mockResolvedValue([
      {
        id: "s1",
        artistSlug: "miguel",
        startsAt: "2027-02-10T10:00:00.000Z",
        endsAt: "2027-02-10T18:00:00.000Z",
        slotType: "full_day",
        status: "AVAILABLE",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ]);
    const { GET } = await import("./route");
    const res = await GET(new Request("http://localhost/api/availability/miguel"), {
      params: Promise.resolve({ slug: "miguel" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.live).toBe(true);
    expect(body.slots).toHaveLength(1);
    expect(body.slots[0].startsAt).toContain("2027-02-10");
  });

  it("returns live:true with empty slots when admin cleared all dates", async () => {
    listAvailable.mockResolvedValue([]);
    const { GET } = await import("./route");
    const res = await GET(new Request("http://localhost/api/availability/miguel"), {
      params: Promise.resolve({ slug: "miguel" }),
    });
    const body = await res.json();
    expect(body.live).toBe(true);
    expect(body.slots).toEqual([]);
  });

  it("returns live:false when the bookings source is unreachable", async () => {
    listAvailable.mockRejectedValue(new Error("connection error"));
    const { GET } = await import("./route");
    const res = await GET(new Request("http://localhost/api/availability/miguel"), {
      params: Promise.resolve({ slug: "miguel" }),
    });
    const body = await res.json();
    expect(body.live).toBe(false);
    expect(body.slots).toEqual([]);
  });
});
