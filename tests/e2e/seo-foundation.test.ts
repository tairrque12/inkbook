import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const ARTIFACT_DIR = "/cursor/stores/bot/inkbook-seo/pr-screenshots";
const FALLBACK_DIR = path.resolve(process.cwd(), "test-results/seo-screenshots");
const AGENT_ARTIFACT_DIR = "/cursor/stores/self/inkbook-seo/pr-screenshots";

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function capture(
  page: import("@playwright/test").Page,
  name: string
): Promise<string> {
  const dirs: string[] = [];
  for (const candidate of [ARTIFACT_DIR, AGENT_ARTIFACT_DIR, FALLBACK_DIR]) {
    try {
      ensureDir(candidate);
      fs.accessSync(candidate, fs.constants.W_OK);
      dirs.push(candidate);
    } catch {
      // try next
    }
  }
  if (dirs.length === 0) {
    dirs.push(ensureDir(FALLBACK_DIR));
  }

  const primary = path.join(dirs[0], name);
  await page.screenshot({ path: primary, fullPage: false });
  for (const dir of dirs.slice(1)) {
    try {
      fs.copyFileSync(primary, path.join(dir, name));
    } catch {
      // best-effort mirrors
    }
  }
  return primary;
}

test.describe("SEO Foundation — landing, sitemap, robots, viral footer", () => {
  test("tattoo-booking-software at 375px: no overflow, CTAs, SEO endpoints, viral footer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });

    await page.goto("/tattoo-booking-software");
    await expect(
      page.getByRole("heading", {
        name: /Stop booking tattoos in Instagram DMs/i,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("link", { name: /Claim your free ink-book\.com link/i }).first()
    ).toHaveAttribute("href", "/signup");
    await expect(
      page.getByRole("link", { name: /See live example/i })
    ).toHaveAttribute("href", "/miguel");

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);

    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapBody = await sitemap.text();
    const locUrls = [...sitemapBody.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (m) => m[1]
    );
    expect(locUrls).toEqual(
      expect.arrayContaining([
        "https://www.ink-book.com/",
        "https://www.ink-book.com/artists",
        "https://www.ink-book.com/tattoo-booking-software",
        "https://www.ink-book.com/signup",
        "https://www.ink-book.com/miguel",
      ])
    );
    expect(
      locUrls.every((u) => new URL(u).origin === "https://www.ink-book.com")
    ).toBe(true);

    const robots = await page.request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsBody = await robots.text();
    expect(robotsBody).toMatch(/Allow:\s*\//i);
    expect(robotsBody).toMatch(/Disallow:\s*\/admin/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/dashboard/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/onboarding/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/api/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/welcome/i);
    const sitemapLine = robotsBody
      .split("\n")
      .find((line) => /^Sitemap:\s*/i.test(line));
    expect(sitemapLine).toBeTruthy();
    const sitemapUrl = sitemapLine!.replace(/^Sitemap:\s*/i, "").trim();
    expect(new URL(sitemapUrl).origin).toBe("https://www.ink-book.com");
    expect(sitemapUrl).toBe("https://www.ink-book.com/sitemap.xml");

    async function expectCanonical(path: string, expected: string) {
      await page.goto(path);
      const href = await page
        .locator('link[rel="canonical"]')
        .first()
        .getAttribute("href");
      expect(href).toBeTruthy();
      expect(new URL(href!).origin).toBe("https://www.ink-book.com");
      expect(href).toBe(expected);
    }

    await expectCanonical("/", "https://www.ink-book.com");
    await expectCanonical("/artists", "https://www.ink-book.com/artists");
    await expectCanonical(
      "/tattoo-booking-software",
      "https://www.ink-book.com/tattoo-booking-software"
    );
    await expectCanonical("/miguel", "https://www.ink-book.com/miguel");
    await expectCanonical("/signup", "https://www.ink-book.com/signup");
    await expectCanonical("/privacy", "https://www.ink-book.com/privacy");
    await expectCanonical("/login", "https://www.ink-book.com/login");

    await page.goto("/login");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/i
    );
    await page.goto("/signup");
    const signupRobots = page.locator('meta[name="robots"]');
    if ((await signupRobots.count()) > 0) {
      expect(await signupRobots.first().getAttribute("content")).not.toMatch(
        /noindex/i
      );
    }

    await page.goto("/miguel");
    const viral = page.getByRole("link", {
      name: /Tattoo artist\? Claim your free ink-book\.com link/i,
    });
    await expect(viral).toBeVisible();
    await expect(viral).toHaveAttribute("href", "/tattoo-booking-software");
  });

  test("PR evidence screenshots at 390 and 1440", async ({ page }) => {
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tattoo-booking-software");
    await expect(
      page.getByRole("heading", {
        name: /Stop booking tattoos in Instagram DMs/i,
      })
    ).toBeVisible();
    await capture(page, "tattoo-booking-software-390.png");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tattoo-booking-software");
    await expect(
      page.getByRole("heading", {
        name: /Stop booking tattoos in Instagram DMs/i,
      })
    ).toBeVisible();
    await capture(page, "tattoo-booking-software-1440.png");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/miguel");
    const viral = page.getByRole("link", {
      name: /Tattoo artist\? Claim your free ink-book\.com link/i,
    });
    await expect(viral).toBeVisible();
    await viral.scrollIntoViewIfNeeded();
    await capture(page, "miguel-viral-footer-390.png");
  });
});
