import { beforeEach, describe, expect, it, vi } from "vitest";

const createConsultation = vi.fn();
const emailsSend = vi.fn();
const artistSingle = vi.fn();

vi.mock("@/services/consultation-service", () => {
  return {
    ConsultationService: class {
      create = createConsultation;
    },
  };
});

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: emailsSend };
  },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === "artists") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: artistSingle,
            })),
          })),
        };
      }
      return {};
    }),
  })),
}));

vi.mock("@/lib/mock-artists", () => ({
  getArtist: vi.fn((slug: string) =>
    slug === "miguel" ? { slug: "miguel", name: "Miguel" } : undefined
  ),
}));

function contactRequest(body: unknown) {
  return new Request("http://localhost/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const goodRef =
  "https://example.supabase.co/storage/v1/object/public/portfolio/consultation-refs/miguel/abc.jpg";

const baseBody = {
  name: "Client Example",
  email: "client@example.test",
  phone: "555-0100",
  idea: "Fine line sleeve",
  preferredDate: "2026-08-01",
  budget: "$800",
  message: "Hello",
};

describe("POST /api/contact", () => {
  beforeEach(() => {
    vi.resetModules();
    createConsultation.mockReset();
    emailsSend.mockReset();
    artistSingle.mockReset();
    createConsultation.mockResolvedValue({ id: "c1" });
    emailsSend.mockResolvedValue({ id: "email-1" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
    process.env.ARTIST_EMAIL = "miguel-fallback@example.test";
    // Avoid the substring "placeholder" which the route treats as a no-op key.
    process.env.RESEND_API_KEY = "re_test_live_key";
  });

  async function loadRoute() {
    return import("./route");
  }

  it("rejects invalid artistSlug with 400", async () => {
    const { POST } = await loadRoute();
    const res = await POST(contactRequest({ ...baseBody, artistSlug: "Bad_Slug!" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/slug/i) });
  });

  it("rejects unknown artistSlug with 404 (does not silently use miguel)", async () => {
    artistSingle.mockResolvedValue({ data: null, error: { message: "not found" } });
    const { POST } = await loadRoute();
    const res = await POST(contactRequest({ ...baseBody, artistSlug: "nobody" }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Artist not found" });
    expect(createConsultation).not.toHaveBeenCalled();
  });

  it("writes consultation under the resolved artist_slug and emails that artist", async () => {
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(contactRequest({ ...baseBody, artistSlug: "ada-ink" }));
    expect(res.status).toBe(200);
    expect(createConsultation).toHaveBeenCalledWith(
      expect.objectContaining({
        artistSlug: "ada-ink",
        customerEmail: "client@example.test",
        tattooIdea: "Fine line sleeve",
      })
    );
    expect(emailsSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: "ada@example.test" })
    );
  });

  it("falls back to ARTIST_EMAIL only for mock-backed miguel without DB email", async () => {
    artistSingle.mockResolvedValue({ data: null, error: { message: "not found" } });
    const { POST } = await loadRoute();
    const res = await POST(contactRequest({ ...baseBody, artistSlug: "miguel" }));
    expect(res.status).toBe(200);
    expect(createConsultation).toHaveBeenCalledWith(
      expect.objectContaining({ artistSlug: "miguel" })
    );
    expect(emailsSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: "miguel-fallback@example.test" })
    );
  });

  it("succeeds without Resend when API key is unset (best-effort)", async () => {
    delete process.env.RESEND_API_KEY;
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const { POST } = await loadRoute();
    const res = await POST(contactRequest({ ...baseBody, artistSlug: "ada-ink" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      roomPath: expect.stringMatching(/^\/request\/c1\./),
    });
    expect(emailsSend).not.toHaveBeenCalled();
    const logged = JSON.stringify(logSpy.mock.calls);
    expect(logged).not.toContain("client@example.test");
    expect(logged).not.toContain("555-0100");
    expect(logged).toContain("ada-ink");
    logSpy.mockRestore();
  });

  it("HTML-escapes XSS payloads in the Resend HTML body", async () => {
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(
      contactRequest({
        ...baseBody,
        artistSlug: "ada-ink",
        name: `<script>alert(1)</script>`,
        idea: `<img onerror=alert(1) src=x>`,
        message: `<b>hi</b>`,
        placement: `Forearm<script>`,
        sessionTier: `Full Day`,
      })
    );
    expect(res.status).toBe(200);
    const html = emailsSend.mock.calls[0][0].html as string;
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img onerror=alert(1) src=x&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("Forearm");
    expect(html).toContain("Full Day");
  });

  it("accepts placement, sessionTier, flexibleDates, pinnedReference, and referenceUrls", async () => {
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(
      contactRequest({
        ...baseBody,
        artistSlug: "ada-ink",
        placement: "Forearm",
        sessionTier: "Full Day · $800–$1,000",
        flexibleDates: true,
        pinnedReference: {
          title: "Lion",
          imageUrl: "/portfolio/a.jpg",
        },
        referenceUrls: [goodRef],
      })
    );
    expect(res.status).toBe(200);
    expect(createConsultation).toHaveBeenCalledWith(
      expect.objectContaining({
        placement: "Forearm",
        budget: "Full Day · $800–$1,000",
        referenceImageUrls: [goodRef],
        message: expect.stringMatching(/Flexible dates/i),
      })
    );
    const html = emailsSend.mock.calls[0][0].html as string;
    expect(html).toContain("Flexible dates");
    expect(html).toContain(goodRef);
    expect(html).toContain("Lion");
  });

  it("rejects arbitrary non-Supabase referenceUrls", async () => {
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(
      contactRequest({
        ...baseBody,
        artistSlug: "ada-ink",
        referenceUrls: ["https://evil.test/steal.jpg"],
      })
    );
    expect(res.status).toBe(400);
    expect(createConsultation).not.toHaveBeenCalled();
  });

  it("rejects protocol-relative //evil.com pinnedReference imageUrl", async () => {
    artistSingle.mockResolvedValue({
      data: { slug: "ada-ink", name: "Ada Ink", email: "ada@example.test" },
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(
      contactRequest({
        ...baseBody,
        artistSlug: "ada-ink",
        pinnedReference: {
          title: "Evil",
          imageUrl: "//evil.com/x.jpg",
        },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/pinnedReference imageUrl must be a safe URL/i);
    expect(createConsultation).not.toHaveBeenCalled();
    expect(emailsSend).not.toHaveBeenCalled();
  });
});
