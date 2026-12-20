import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const upload = vi.fn();
const getPublicUrl = vi.fn();
const fromStorage = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    storage: { from: fromStorage },
  })),
}));

function jpegBytes() {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
}

function makeFile(bytes: Uint8Array, type: string, name: string) {
  const copy = Uint8Array.from(bytes);
  return new File([copy.buffer], name, { type });
}

function makePost(artistSlug: string | null, file: File | null): NextRequest {
  const form = new FormData();
  if (artistSlug != null) form.set("artistSlug", artistSlug);
  if (file) form.set("file", file);
  return { formData: async () => form } as unknown as NextRequest;
}

describe("POST /api/contact/upload", () => {
  beforeEach(() => {
    vi.resetModules();
    upload.mockReset();
    getPublicUrl.mockReset();
    fromStorage.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
    upload.mockResolvedValue({ error: null });
    getPublicUrl.mockReturnValue({
      data: {
        publicUrl:
          "https://example.supabase.co/storage/v1/object/public/portfolio/consultation-refs/miguel/x.jpg",
      },
    });
    fromStorage.mockReturnValue({ upload, getPublicUrl });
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

  it("rejects missing file", async () => {
    const { POST } = await loadRoute();
    const res = await POST(makePost("miguel", null));
    expect(res.status).toBe(400);
  });

  it("rejects MIME / magic-byte mismatch", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/png", "lie.png"))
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
    // Override size reporting via Object.defineProperty if File truncates in env
    Object.defineProperty(file, "size", { value: 10 * 1024 * 1024 + 1 });
    const res = await POST(makePost("miguel", file));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/10MB/i) });
  });

  it("uploads under consultation-refs/<slug>/<uuid>.jpg and returns URL", async () => {
    const { POST } = await loadRoute();
    const res = await POST(
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "evil.exe.php"))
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
      makePost("miguel", makeFile(jpegBytes(), "image/jpeg", "a.jpg"))
    );
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({
      error: expect.stringMatching(/could not upload/i),
    });
  });
});
