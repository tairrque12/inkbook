import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/admin-auth";

const cookieGet = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: cookieGet })),
}));

describe("session-auth", () => {
  beforeEach(() => {
    cookieGet.mockReset();
  });

  it("isValidArtistSlug accepts alphanumeric hyphens only", async () => {
    const { isValidArtistSlug } = await import("./session-auth");
    expect(isValidArtistSlug("miguel")).toBe(true);
    expect(isValidArtistSlug("artist-2")).toBe(true);
    expect(isValidArtistSlug("Bad_Slug")).toBe(false);
    expect(isValidArtistSlug("")).toBe(false);
    expect(isValidArtistSlug("../x")).toBe(false);
  });

  it("isArtistAuthenticated accepts a matching inkbook-session-<slug> token", async () => {
    const { isArtistAuthenticated } = await import("./session-auth");
    const token = await createSessionToken("ada-ink");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-ada-ink" ? { value: token } : undefined
    );
    expect(await isArtistAuthenticated("ada-ink")).toBe(true);
  });

  it("isArtistAuthenticated rejects missing or mismatched slug cookies", async () => {
    const { isArtistAuthenticated } = await import("./session-auth");
    const token = await createSessionToken("other-artist");
    cookieGet.mockImplementation((name: string) =>
      name === "inkbook-session-other-artist" ? { value: token } : undefined
    );
    expect(await isArtistAuthenticated("ada-ink")).toBe(false);

    cookieGet.mockReturnValue(undefined);
    expect(await isArtistAuthenticated("ada-ink")).toBe(false);
  });
});
