import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots.ts", () => {
  it("exports MetadataRoute.Robots with public allow and private disallows", () => {
    const result = robots();
    expect(result.rules).toMatchObject({
      allow: "/",
      disallow: ["/admin", "/dashboard", "/onboarding", "/api", "/welcome", "/request"],
    });
    expect(result.sitemap).toBe("https://www.ink-book.com/sitemap.xml");
    expect(new URL(String(result.sitemap)).origin).toBe(
      "https://www.ink-book.com"
    );
  });
});
