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
    expect(sitemapBody).toContain("https://ink-book.com/");
    expect(sitemapBody).toContain("https://ink-book.com/artists");
    expect(sitemapBody).toContain("https://ink-book.com/tattoo-booking-software");
    expect(sitemapBody).toContain("https://ink-book.com/signup");
    expect(sitemapBody).toContain("https://ink-book.com/miguel");

    const robots = await page.request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsBody = await robots.text();
    expect(robotsBody).toMatch(/Allow:\s*\//i);
    expect(robotsBody).toMatch(/Disallow:\s*\/admin/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/dashboard/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/onboarding/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/api/i);
    expect(robotsBody).toMatch(/Disallow:\s*\/welcome/i);
    expect(robotsBody).toContain("https://ink-book.com/sitemap.xml");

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
