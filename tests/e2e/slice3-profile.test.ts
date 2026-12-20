import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const ARTIFACT_DIR = "/cursor/stores/bot/inkbook-slice3/pr-screenshots";
const FALLBACK_DIR = path.resolve(process.cwd(), "test-results/slice3-screenshots");
const AGENT_ARTIFACT_DIR = "/cursor/stores/self/inkbook-slice3/pr-screenshots";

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

test.describe("Slice 3 — Artist Profile V2 + Piece Sheet", () => {
  test("mobile 390×844 Work tab + Piece Sheet without overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.goto("/miguel");
    await page.waitForSelector('h1:text-is("Miguel")');
    await page.waitForTimeout(500);

    await expect(page.getByRole("link", { name: "inkbook", exact: true })).toBeVisible();
    await expect(page.getByText(/Books Open/i)).toBeVisible();
    await expect(page.getByRole("tab", { name: /Work/i })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Selected Work" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Book with Miguel/i })).toBeVisible();
    await expect(page.getByText(/NEXT OPEN/i)).toBeVisible();
    // No per-piece dollar prices on grid cards
    await expect(page.getByTestId("portfolio-section").getByText(/\$\d/)).toHaveCount(0);

    const workShot = await capture(page, "miguel-work-390.png");
    expect(workShot.scrollWidth).toBeLessThanOrEqual(workShot.innerWidth);

    await page.getByTestId("portfolio-section").getByRole("button", { name: /Inspect / }).first().click();
    await expect(page.getByRole("dialog", { name: "Piece details" })).toBeVisible();
    await expect(page.getByText(/1 \/ \d+/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Save ref/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Book a piece like this/i })).toBeVisible();

    const sheetShot = await capture(page, "miguel-piece-sheet-390.png");
    expect(sheetShot.scrollWidth).toBeLessThanOrEqual(sheetShot.innerWidth);

    await page.getByRole("button", { name: /Book a piece like this/i }).click();
    await expect(page.getByRole("dialog", { name: "Piece details" })).not.toBeVisible();
    await expect(page.getByTestId("pinned-reference")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Calendar & Pricing/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    const hydrationNoise = consoleErrors.filter(
      (t) =>
        /#418\b/i.test(t) ||
        /hydrat/i.test(t) ||
        /did not match/i.test(t) ||
        /Text content does not match/i.test(t)
    );
    expect(hydrationNoise, `Unexpected console errors: ${consoleErrors.join("\n")}`).toEqual([]);
  });

  test("desktop 1440×900 centered profile without wall-to-wall stretch", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/miguel");
    await page.waitForSelector('h1:text-is("Miguel")');
    await page.waitForTimeout(400);

    const layout = await page.evaluate(() => {
      const main = document.querySelector(".artist-storefront > div");
      const rect = main?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        contentWidth: rect?.width ?? 0,
      };
    });

    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
    expect(layout.contentWidth).toBeLessThanOrEqual(980);

    await page.getByTestId("portfolio-section").getByRole("button", { name: /Inspect / }).first().click();
    await expect(page.getByRole("dialog", { name: "Piece details" })).toBeVisible();

    const desktopShot = await capture(page, "miguel-piece-sheet-1440.png");
    expect(desktopShot.scrollWidth).toBeLessThanOrEqual(desktopShot.innerWidth);

    await page.getByRole("button", { name: "Close piece viewer" }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const workDesktop = await capture(page, "miguel-work-1440.png");
    expect(workDesktop.scrollWidth).toBeLessThanOrEqual(workDesktop.innerWidth);
  });
});
