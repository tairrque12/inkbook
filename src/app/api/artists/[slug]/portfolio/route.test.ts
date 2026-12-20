import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { createSessionToken } from "@/lib/admin-auth";

const cookieGet = vi.fn();
const upload = vi.fn();
const getPublicUrl = vi.fn();
const fromStorage = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: cookieGet })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    storage: { from: fromStorage },
  })),
}));

function jpegBytes() {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
}

function pngBytes() {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
}

function makeFile(bytes: Uint8Array, type: string, name: string) {
  // Copy into a plain ArrayBuffer so File's BlobPart typing accepts it under TS 5.x.
  const copy = Uint8Array.from(bytes);
  return new File([copy.buffer], name, { type });
}

/** Avoid NextRequest body round-trip which can corrupt File bytes in tests. */
function makePost(_slug: string, file: File | null): NextRequest {
  const form = new FormData();
  if (file) form.set("file", file);
  return { formData: async () => form } as unknown as NextRequest;
}

describe("POST /api/artists/[slug]/portfolio", () => {
  beforeEach(() => {
    vi.resetModules();
    cookieGet.mockReset();
    upload.mockReset();
    getPublicUrl.mockReset();
    fromStorage.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";

    upload.mockResolvedValue({ error: null });
    getPublicUrl.mockReturnValue({ data: { publicUrl: "https://cdn.example.test/p.jpg" } });
    fromStorage.mockReturnValue({ upload, getPublicUrl });
  });

  async function loadRoute() {
    return import("./route");
  }

  it("returns 401 when unauthenticated", async () => {
    cookieGet.mockReturnValue(undefined);
    const { POST } = await loadRoute();
    const res = await POST(makePost("ada-ink", makeFile(jpegBytes(), "image/jpeg", "a.jpg")), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("returns 401 when session is for a different slug", async () => {
    const token = await createSessionToken("other-artist");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-other-artist" ? { value: token } : undefined
    );
    const { POST } = await loadRoute();
    const res = await POST(makePost("ada-ink", makeFile(jpegBytes(), "image/jpeg", "a.jpg")), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 201 when authenticated and derives extension from MIME (ignores filename)", async () => {
    const token = await createSessionToken("ada-ink");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    const { POST } = await loadRoute();
    // Hostile filename extension should be ignored in favor of MIME → jpg
    const res = await POST(
      makePost("ada-ink", makeFile(jpegBytes(), "image/jpeg", "evil.exe.php")),
      { params: Promise.resolve({ slug: "ada-ink" }) }
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ url: "https://cdn.example.test/p.jpg" });
    expect(upload).toHaveBeenCalled();
    const filename = upload.mock.calls[0][0] as string;
    expect(filename).toMatch(/^ada-ink\/.+\.jpg$/);
    expect(filename).not.toMatch(/exe|php/);
  });

  it("rejects content-type / magic-byte mismatches and oversize files", async () => {
    const token = await createSessionToken("ada-ink");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    const { POST } = await loadRoute();

    const mismatch = await POST(
      makePost("ada-ink", makeFile(pngBytes(), "image/jpeg", "fake.jpg")),
      { params: Promise.resolve({ slug: "ada-ink" }) }
    );
    expect(mismatch.status).toBe(400);
    expect(await mismatch.json()).toMatchObject({ error: expect.stringMatching(/content|type|bytes/i) });

    const big = new Uint8Array(8 * 1024 * 1024 + 1);
    big.set([0xff, 0xd8, 0xff], 0);
    const oversize = await POST(
      makePost("ada-ink", makeFile(big, "image/jpeg", "big.jpg")),
      { params: Promise.resolve({ slug: "ada-ink" }) }
    );
    expect(oversize.status).toBe(400);
    expect(await oversize.json()).toMatchObject({ error: expect.stringMatching(/8MB/i) });
  });
});
