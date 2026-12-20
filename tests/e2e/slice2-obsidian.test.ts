import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const ARTIFACT_DIR = "/cursor/stores/bot/inkbook-slice2/pr-screenshots";
const FALLBACK_DIR = path.resolve(process.cwd(), "test-results/slice2-screenshots");
const AGENT_ARTIFACT_DIR = "/cursor/stores/self/inkbook-slice2/pr-screenshots";

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function capture(
  page: import("@playwright/test").Page,
  name: string
): Promise<{ path: string; scrollWidth: number; innerWidth: number }> {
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

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  return { path: primary, ...metrics };
}

test.describe("Slice 2 — Obsidian Gallery homepage & directory", () => {
  test("homepage shows Option A hero art + Slice 1 copy at 390px without overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.goto("/");
    await page.waitForSelector('img[alt="Miguel tattoo portfolio hero"]');
    await page.waitForTimeout(700);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Live in 6 quick steps/i
    );
    await expect(
      page.getByRole("navigation").getByRole("link", { name: /^sign in$/i })
    ).toHaveAttribute("href", "/login");
    const primaryCta = page.getByRole("link", { name: /get your artist page/i }).first();
    await expect(primaryCta).toBeVisible();
    const primaryBox = await primaryCta.boundingBox();
    const secondaryCta = page.getByRole("link", { name: /see miguel/i }).first();
    const secondaryBox = await secondaryCta.boundingBox();
    expect(primaryBox, "primary CTA box").toBeTruthy();
    expect(secondaryBox, "secondary CTA box").toBeTruthy();
    // Full-bleed mobile CTA stack (leave ~40px for page gutters at 390)
    expect(primaryBox!.width).toBeGreaterThan(320);
    expect(secondaryBox!.width).toBeGreaterThan(320);

    // Real portfolio art near the fold
    const heroImg = page.locator('img[alt="Miguel tattoo portfolio hero"]');
    await expect(heroImg).toBeVisible();
    await expect(heroImg).toHaveAttribute("src", /MiguelTat1/i);

    // Font variables from next/font/google on <html>
    const fontVars = await page.evaluate(() => {
      const html = document.documentElement;
      const styles = getComputedStyle(html);
      return {
        playfair: styles.getPropertyValue("--font-playfair").trim(),
        jakarta: styles.getPropertyValue("--font-jakarta").trim(),
        bodyFamily: getComputedStyle(document.body).fontFamily,
        headingFamily: getComputedStyle(
          document.querySelector("h1") as HTMLElement
        ).fontFamily,
      };
    });
    expect(fontVars.playfair.length).toBeGreaterThan(0);
    expect(fontVars.jakarta.length).toBeGreaterThan(0);
    expect(fontVars.bodyFamily.toLowerCase()).toMatch(/jakarta|plus jakarta/i);
    expect(fontVars.headingFamily.toLowerCase()).toMatch(/playfair/i);

    const shot = await capture(page, "home-fold-390.png");
    expect(shot.scrollWidth).toBeLessThanOrEqual(shot.innerWidth);

    const hydrationNoise = consoleErrors.filter(
      (t) =>
        /#418\b/i.test(t) ||
        /hydrat/i.test(t) ||
        /did not match/i.test(t) ||
        /Text content does not match/i.test(t)
    );
    expect(hydrationNoise, consoleErrors.join("\n")).toEqual([]);
  });

  test("homepage desktop 1440 composition stays centered without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });

    await page.goto("/");
    await page.waitForSelector('img[alt="Miguel tattoo portfolio hero"]');
    await page.waitForTimeout(700);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Live in 6 quick steps/i
    );

    const shot = await capture(page, "home-fold-1440.png");
    expect(shot.scrollWidth).toBeLessThanOrEqual(shot.innerWidth);
  });

  test("/artists directory cards show thumbnails + monogram fallback at 390 & 1440", async ({
    page,
  }) => {
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });
    await page.route("**/api/artists", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            slug: "miguel",
            name: "Miguel",
            location: "Austin, TX",
            styles: ["Realism"],
            bio: "",
            thumbnail: "/portfolio/MiguelTat1.JPEG",
            portfolioCount: 9,
          },
          {
            slug: "case-test",
            name: "Case Test",
            location: "austin, tx",
            styles: ["Fine Line"],
            bio: "",
            thumbnail: null,
            portfolioCount: 0,
          },
        ]),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/artists");

    const miguelCard = page.getByRole("link", { name: /miguel/i });
    await expect(miguelCard.locator("img")).toHaveAttribute(
      "src",
      "/portfolio/MiguelTat1.JPEG"
    );
    await expect(page.getByText("Austin, TX", { exact: true }).first()).toBeVisible();

    const fallbackCard = page.getByRole("link", { name: /case test/i });
    await expect(fallbackCard).toContainText("Portfolio coming soon");
    await expect(fallbackCard).toContainText("C");
    await expect(page.getByText("Austin, TX", { exact: true }).nth(1)).toBeVisible();
    await expect(page.getByText(/^austin, tx$/)).toHaveCount(0);

    const mobile = await capture(page, "artists-fold-390.png");
    expect(mobile.scrollWidth).toBeLessThanOrEqual(mobile.innerWidth);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/artists");
    await expect(miguelCard.locator("img")).toBeVisible();
    const desktop = await capture(page, "artists-fold-1440.png");
    expect(desktop.scrollWidth).toBeLessThanOrEqual(desktop.innerWidth);
  });
});
