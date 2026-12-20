import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import {
  MAX_CONSULTATION_REFS_PER_ARTIST,
  UPLOAD_RATE_MAX,
} from "@/lib/upload-rate-limit";

const upload = vi.fn();
const getPublicUrl = vi.fn();
const list = vi.fn();
const fromStorage = vi.fn();
const maybeSingle = vi.fn();
const eq = vi.fn();
const select = vi.fn();
const fromTable = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    storage: { from: fromStorage },
    from: fromTable,
  })),
}));

function jpegBytes() {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
}

function makeFile(bytes: Uint8Array, type: string, name: string) {
  const copy = Uint8Array.from(bytes);
  return new File([copy.buffer], name, { type });
}

function makePost(
  artistSlug: string | null,
  file: File | null,
  ip = "203.0.113.10"
): NextRequest {
  const form = new FormData();
  if (artistSlug != null) form.set("artistSlug", artistSlug);
  if (file) form.set("file", file);
  return {
    formData: async () => form,
    headers: {
      get: (name: string) => (name.toLowerCase() === "x-forwarded-for" ? ip : null),
    },
  } as unknown as NextRequest;
}

describe("POST /api/contact/upload", () => {
  beforeEach(() => {
    vi.resetModules();
    upload.mockReset();
    getPublicUrl.mockReset();
    list.mockReset();
    fromStorage.mockReset();
    maybeSingle.mockReset();
    eq.mockReset();
    select.mockReset();
    fromTable.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
    upload.mockResolvedValue({ error: null });
    list.mockResolvedValue({ data: [], error: null });
    getPublicUrl.mockReturnValue({
      data: {
        publicUrl:
          "https://example.supabase.co/storage/v1/object/public/portfolio/consultation-refs/miguel/x.jpg",
      },
    });
    fromStorage.mockReturnValue({ upload, getPublicUrl, list });
    maybeSingle.mockResolvedValue({ data: null });
    eq.mockReturnValue({ maybeSingle });
    select.mockReturnValue({ eq });
    fromTable.mockReturnValue({ select });
  });

  async function loadRoute() {
    return import("./route");
  }

  it("rejects invalid artistSlug (path traversal / charset)", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("../etc", makeFile(jpegBytes(), "image/jpeg", "a.jpg"))
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/slug/i) });
    expect(upload).not.toHaveBeenCalled();
  });

  it("rejects unknown artist slugs before writing storage", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("nobody", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.11")
    );
    expect(res.status).toBe(404);
    expect(upload).not.toHaveBeenCalled();
  });

  it("rejects missing file", async () => {
    const { POST } = await loadRoute();
    const res = await POST(makePost("miguel", null, "203.0.113.12"));
    expect(res.status).toBe(400);
  });

  it("rejects MIME / magic-byte mismatch", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/png", "lie.png"), "203.0.113.13")
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: expect.stringMatching(/content type/i),
    });
  });

  it("rejects oversize files", async () => {
    const { POST } = await loadRoute();
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big[0] = 0xff;
    big[1] = 0xd8;
    big[2] = 0xff;
    const file = new File([big.buffer], "big.jpg", { type: "image/jpeg" });
    Object.defineProperty(file, "size", { value: 10 * 1024 * 1024 + 1 });
    const res = await POST(makePost("miguel", file, "203.0.113.14"));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/10MB/i) });
  });

  it("allows uploads for a DB-backed artist that is not in mock data", async () => {
    maybeSingle.mockResolvedValue({ data: { slug: "ada-ink" } });
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("ada-ink", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.19")
    );
    expect(res.status).toBe(201);
    const filename = upload.mock.calls[0][0] as string;
    expect(filename).toMatch(/^consultation-refs\/ada-ink\/.+\.jpg$/);
  });

  it("uploads under consultation-refs/<slug>/<uuid>.jpg and returns URL", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "evil.exe.php"), "203.0.113.15")
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      url: expect.stringContaining("consultation-refs"),
    });
    const filename = upload.mock.calls[0][0] as string;
    expect(filename).toMatch(/^consultation-refs\/miguel\/.+\.jpg$/);
    expect(filename).not.toMatch(/exe|php/);
  });

  it("returns honest error when storage upload fails", async () => {
    upload.mockResolvedValue({ error: { message: "quota" } });
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.16")
    );
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({
      error: expect.stringMatching(/could not upload/i),
    });
  });

  it("rate-limits repeated anonymous uploads from the same IP", async () => {
    const { POST } = await loadRoute();
    const file = makeFile(jpegBytes(), "image/jpeg", "a.jpg");
    const ip = "203.0.113.99";
    for (let i = 0; i < UPLOAD_RATE_MAX; i++) {
      const res = await POST(makePost("miguel", file, ip));
      expect(res.status).toBe(201);
    }
    const blocked = await POST(makePost("miguel", file, ip));
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({
      error: expect.stringMatching(/too many uploads/i),
    });
  });

  it("rejects uploads when the artist consultation-refs prefix is at the cap", async () => {
    list.mockResolvedValue({
      data: Array.from({ length: MAX_CONSULTATION_REFS_PER_ARTIST }, (_, i) => ({
        name: `${i}.jpg`,
      })),
      error: null,
    });
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.17")
    );
    expect(res.status).toBe(429);
    expect(upload).not.toHaveBeenCalled();
  });

  it("returns 404 when the DB artist lookup throws", async () => {
    maybeSingle.mockRejectedValue(new Error("db down"));
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("ada-ink", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.20")
    );
    expect(res.status).toBe(404);
    expect(upload).not.toHaveBeenCalled();
  });

  it("returns an honest error when listing existing refs fails", async () => {
    list.mockResolvedValue({ data: null, error: { message: "list failed" } });
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "a.jpg"), "203.0.113.18")
    );
    expect(res.status).toBe(500);
    expect(upload).not.toHaveBeenCalled();
  });
});
