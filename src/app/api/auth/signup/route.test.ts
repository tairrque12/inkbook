import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

describe("signup slug availability", () => {
  it("rejects the reserved privacy slug so it cannot collide with /privacy", async () => {
    const req = new NextRequest(
      "https://www.ink-book.com/api/auth/signup?slug=privacy"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ available: false });
  });
});
