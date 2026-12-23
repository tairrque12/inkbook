import { beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForTokens = vi.fn();
const getOAuthConfig = vi.fn();
const saveRefreshToken = vi.fn();

vi.mock("@/lib/google-oauth", async (original) => ({
  ...(await original<typeof import("@/lib/google-oauth")>()),
  exchangeCodeForTokens: (...args: unknown[]) => exchangeCodeForTokens(...args),
  getOAuthConfig: (...args: unknown[]) => getOAuthConfig(...args),
}));

// Who is signed in is covered in src/services/google-connect.test.ts.
vi.mock("@/lib/admin-supabase", () => ({ requireAuth: async () => true }));

vi.mock("@/services/artist-token-store", () => ({
  SupabaseVaultTokenStore: class {
    saveRefreshToken = saveRefreshToken;
  },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({})),
}));

function callbackUrl(query: Record<string, string>) {
  const params = new URLSearchParams(query);
  // The cookie the browser was given when the artist started connecting.
  const headers = query.state ? { cookie: `inkbook-gcal=${query.state}` } : undefined;
  return new Request(`http://localhost/api/auth/google/callback?${params}`, { headers });
}

describe("GET /api/auth/google/callback", () => {
  beforeEach(() => {
    vi.resetModules();
    exchangeCodeForTokens.mockReset();
    getOAuthConfig.mockReset();
    saveRefreshToken.mockReset();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key";
    process.env.NEXT_PUBLIC_BASE_URL = "https://ink-book.com";
    getOAuthConfig.mockReturnValue({
      clientId: "id",
      clientSecret: "secret",
      redirectUri: "https://ink-book.com/api/auth/google/callback",
    });
  });

  async function loadRoute() {
    return import("./route");
  }

  it("never reflects OAuth error query params into the HTML body (CodeQL js/reflected-xss)", async () => {
    const { GET } = await loadRoute();
    const payload = `<img src=x onerror=alert(1)>`;
    const res = await GET(callbackUrl({ error: payload }));
    const body = await res.text();

    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toBe("text/html");
    expect(body).not.toContain(payload);
    expect(body).not.toContain("onerror");
    expect(body).toContain("Connection failed.");
    expect(body).toMatch(/authorization was denied|denied|try again/i);
  });

  it("logs Supabase write failures with a constant format string (CodeQL js/tainted-format-string)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    exchangeCodeForTokens.mockResolvedValue({
      access_token: "access",
      refresh_token: "refresh",
    });
    saveRefreshToken.mockRejectedValue(new Error("%s;%s;pwned"));

    const { GET } = await loadRoute();
    const slug = "%s<script>alert(1)</script>";
    const res = await GET(callbackUrl({ code: "auth-code", state: `${slug}.nonce` }));
    const body = await res.text();

    expect(res.status).toBe(500);
    expect(body).not.toContain(slug);
    expect(body).toContain("Failed to save calendar connection");

    expect(errorSpy).toHaveBeenCalled();
    const [format, ...args] = errorSpy.mock.calls[0] ?? [];
    expect(typeof format).toBe("string");
    // First arg must be a constant format — no user-controlled interpolation.
    expect(format).not.toContain(slug);
    expect(format).not.toContain("%s;%s;pwned");
    expect(format).not.toMatch(/\$\{/);
    // Structured args may carry the values separately.
    expect(args.some((a) => a === slug || (typeof a === "object" && a !== null))).toBe(true);

    errorSpy.mockRestore();
  });

  it("returns a static success page when tokens persist", async () => {
    exchangeCodeForTokens.mockResolvedValue({
      access_token: "access",
      refresh_token: "refresh",
    });
    saveRefreshToken.mockResolvedValue(undefined);

    const { GET } = await loadRoute();
    const res = await GET(callbackUrl({ code: "auth-code", state: "ada-ink.nonce" }));
    const body = await res.text();

    expect(res.status).toBe(200);
    expect(body).toContain("Calendar connected successfully");
    expect(saveRefreshToken).toHaveBeenCalledWith("ada-ink", "refresh");
  });

  it("returns a static missing-params error without echoing query values", async () => {
    const { GET } = await loadRoute();
    const res = await GET(callbackUrl({ state: "<script>x</script>" }));
    const body = await res.text();

    expect(res.status).toBe(400);
    expect(body).toContain("Missing code or state parameter.");
    expect(body).not.toContain("<script>");
  });
});
