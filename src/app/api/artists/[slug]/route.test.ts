import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createSessionToken } from "@/lib/admin-auth";

const cookieGet = vi.fn();
const updateEq = vi.fn();
const fromMock = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: cookieGet })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: fromMock,
    auth: { admin: { deleteUser: vi.fn() } },
  })),
}));

function makePatchRequest(body: unknown) {
  return new NextRequest("http://localhost/api/artists/ada-ink", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/artists/[slug]", () => {
  beforeEach(() => {
    vi.resetModules();
    cookieGet.mockReset();
    updateEq.mockReset();
    fromMock.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";

    updateEq.mockResolvedValue({ error: null });
    fromMock.mockReturnValue({
      update: vi.fn(() => ({ eq: updateEq })),
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: { id: "user-1" }, error: null }),
        })),
      })),
      delete: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
    });
  });

  async function loadRoute() {
    return import("./route");
  }

  it("returns 401 when unauthenticated", async () => {
    cookieGet.mockReturnValue(undefined);
    const { PATCH } = await loadRoute();
    const res = await PATCH(makePatchRequest({ bio: "hi" }), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("returns 401 when session cookie is for a different artist slug", async () => {
    const token = await createSessionToken("other-artist");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-other-artist" ? { value: token } : undefined
    );
    const { PATCH } = await loadRoute();
    const res = await PATCH(makePatchRequest({ bio: "hi" }), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 200 when authenticated with inkbook-session-<slug>", async () => {
    const token = await createSessionToken("ada-ink");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    const { PATCH } = await loadRoute();
    const res = await PATCH(makePatchRequest({ bio: "Custom realism" }), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(updateEq).toHaveBeenCalledWith("slug", "ada-ink");
  });

  it("rejects invalid slug format and empty updates", async () => {
    const token = await createSessionToken("ada-ink");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    const { PATCH } = await loadRoute();

    const badSlug = await PATCH(makePatchRequest({ bio: "x" }), {
      params: Promise.resolve({ slug: "Bad_Slug" }),
    });
    expect(badSlug.status).toBe(400);

    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    const empty = await PATCH(makePatchRequest({ unknown: true }), {
      params: Promise.resolve({ slug: "ada-ink" }),
    });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toMatchObject({ error: expect.stringMatching(/no valid|empty/i) });
  });
});

describe("POST /api/auth/signup session cookie (onboarding path)", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
  });

  it("sets inkbook-session-<slug> that authorizes later artist PATCH", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const createUser = vi.fn().mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    });
    const { createClient } = await import("@supabase/supabase-js");
    vi.mocked(createClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === "artists") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn().mockResolvedValue({ data: null, error: null }),
              })),
            })),
            insert,
          };
        }
        return {};
      }),
      auth: { admin: { createUser, deleteUser: vi.fn() } },
    } as never);

    const { POST } = await import("../../auth/signup/route");
    const req = new NextRequest("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Ada Ink",
        slug: "ada-ink",
        email: "ada@example.test",
        password: "password123",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/inkbook-session-ada-ink=/);

    const match = setCookie.match(/inkbook-session-ada-ink=([^;]+)/);
    expect(match?.[1]).toBeTruthy();
    const { verifySessionToken } = await import("@/lib/admin-auth");
    expect(await verifySessionToken(decodeURIComponent(match![1]), "ada-ink")).toBe(true);
  });
});
