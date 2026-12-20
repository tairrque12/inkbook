import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const ARTIFACT_DIR = "/cursor/stores/bot/inkbook-home-v3/pr-screenshots";
const FALLBACK_DIR = path.resolve(process.cwd(), "test-results/home-v3-screenshots");
const AGENT_ARTIFACT_DIR = "/cursor/stores/self/inkbook-home-v3/pr-screenshots";

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function capture(
  page: import("@playwright/test").Page,
  name: string,
  fullPage = false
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
  await page.screenshot({ path: primary, fullPage });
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

test.describe("Slice 2 — Option C Search-First Discovery homepage", () => {
  test("homepage Option C hero at 390px — CTAs above fold, no overflow", async ({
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
      /Book real tattoo artists/i
    );
    await expect(
      page.getByRole("navigation", { name: /primary/i }).getByRole("link", {
        name: /^sign in$/i,
      })
    ).toHaveAttribute("href", "/login");

    const primaryCta = page
      .getByRole("link", { name: /find & book an artist/i })
      .first();
    const secondaryCta = page
      .getByRole("link", { name: /i'm an artist — claim free page/i })
      .first();
    await expect(primaryCta).toBeVisible();
    await expect(primaryCta).toHaveAttribute("href", "/artists");
    await expect(secondaryCta).toBeVisible();
    await expect(secondaryCta).toHaveAttribute("href", "/signup");

    const primaryBox = await primaryCta.boundingBox();
    const secondaryBox = await secondaryCta.boundingBox();
    expect(primaryBox, "primary CTA box").toBeTruthy();
    expect(secondaryBox, "secondary CTA box").toBeTruthy();
    expect(primaryBox!.y + primaryBox!.height).toBeLessThanOrEqual(844);
    expect(secondaryBox!.y + secondaryBox!.height).toBeLessThanOrEqual(844);

    const heroImg = page.locator('img[alt="Miguel tattoo portfolio hero"]');
    await expect(heroImg).toBeVisible();
    await expect(heroImg).toHaveAttribute("src", /MiguelTat1/i);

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

    const shot = await capture(page, "home-390-fold.png", false);
    expect(shot.scrollWidth).toBeLessThanOrEqual(shot.innerWidth);
    await capture(page, "home-390-full.png", true);

    const hydrationNoise = consoleErrors.filter(
      (t) =>
        /#418\b/i.test(t) ||
        /hydrat/i.test(t) ||
        /did not match/i.test(t) ||
        /Text content does not match/i.test(t)
    );
    expect(hydrationNoise, consoleErrors.join("\n")).toEqual([]);
  });

  test("homepage desktop 1440 Option C composition without horizontal overflow", async ({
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
      /Book real tattoo artists/i
    );

    const primaryCta = page
      .getByRole("link", { name: /find & book an artist/i })
      .first();
    const secondaryCta = page
      .getByRole("link", { name: /i'm an artist — claim free page/i })
      .first();
    const primaryBox = await primaryCta.boundingBox();
    const secondaryBox = await secondaryCta.boundingBox();
    expect(primaryBox!.y + primaryBox!.height).toBeLessThanOrEqual(900);
    expect(secondaryBox!.y + secondaryBox!.height).toBeLessThanOrEqual(900);

    const shot = await capture(page, "home-1440-fold.png", false);
    expect(shot.scrollWidth).toBeLessThanOrEqual(shot.innerWidth);
    await capture(page, "home-1440-full.png", true);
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
