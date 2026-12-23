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
    await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();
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
    await expect(page.getByTestId("booking-drawer")).toBeVisible();
    await expect(page.getByTestId("pinned-reference-pill")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Scope & Estimate/i })).toBeVisible();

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

    await expect(page.getByRole("heading", { name: "Miguel", exact: true })).toBeVisible();
    await expect(page.getByText(/Books Open/i)).toBeVisible();
    await expect(page.getByRole("tab", { name: /Work/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();

    const layout = await page.evaluate(() => {
      const main = document.querySelector(".artist-storefront > div");
      const rect = main?.getBoundingClientRect();
      const hero = document.querySelector('[data-testid="profile-hero-frame"]');
      const heroRect = hero?.getBoundingClientRect();
      const name = document.querySelector("h1")?.getBoundingClientRect();
      const tabs = document.querySelector('[role="tablist"]')?.getBoundingClientRect();
      const dock = document.querySelector(".artist-dock")?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        contentWidth: rect?.width ?? 0,
        heroWidth: heroRect?.width ?? 0,
        heroHeight: heroRect?.height ?? 0,
        nameBottom: name?.bottom ?? 0,
        tabsBottom: tabs?.bottom ?? 0,
        dockTop: dock?.top ?? window.innerHeight,
      };
    });

    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
    expect(layout.contentWidth).toBeLessThanOrEqual(1320);
    expect(layout.heroWidth).toBeGreaterThanOrEqual(400);
    expect(layout.heroWidth).toBeLessThanOrEqual(660);
    expect(layout.heroHeight).toBeGreaterThanOrEqual(410);
    expect(layout.heroHeight).toBeLessThanOrEqual(layout.innerHeight);
    expect(layout.nameBottom).toBeLessThan(layout.dockTop);
    expect(layout.tabsBottom).toBeLessThan(layout.dockTop);
    expect(layout.tabsBottom).toBeLessThanOrEqual(layout.innerHeight);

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

  test("Calendar & Pricing shows the full interactive calendar and prefills the chosen date", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Deterministic live slots for calendar regression (same source as /admin)
    // The fixtures use fixed dates, so the browser clock is fixed too.
    await page.clock.setFixedTime(new Date("2026-12-19T12:00:00"));
    await page.route("**/api/availability/miguel", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          live: true,
          slots: ["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"].map((d, i) => ({
            id: `s3-${i}`,
            startsAt: `${d}T10:00:00.000Z`,
            endsAt: `${d}T18:00:00.000Z`,
            slotType: "full_day",
          })),
        }),
      });
    });
    await page.goto("/miguel");
    await page.getByRole("tab", { name: /Calendar & Pricing/i }).click();
    await expect(page.getByRole("heading", { name: "Open Calendar" })).toBeVisible();
    await expect(page.getByTestId("calendar-grid")).toBeVisible();

    await page.getByTestId("calendar-grid").scrollIntoViewIfNeeded();
    const calShot = await capture(page, "miguel-calendar-390.png");
    expect(calShot.scrollWidth).toBeLessThanOrEqual(calShot.innerWidth);

    const openDay = page.getByRole("button", { name: /2026-12-22/i });
    await expect(openDay).toBeVisible();
    await openDay.click();
    await expect(page.getByText(/Tue, Dec 22 selected/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue to Scope & Estimate/i })).toBeVisible();
  });

  test("submitting a pinned piece includes the reference in /api/contact", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The fixtures use fixed dates, so the browser clock is fixed too.
    await page.clock.setFixedTime(new Date("2026-12-19T12:00:00"));
    await page.route("**/api/availability/miguel", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          live: true,
          slots: ["2026-12-22", "2026-12-28"].map((d, i) => ({
            id: `s3c-${i}`,
            startsAt: `${d}T10:00:00.000Z`,
            endsAt: `${d}T18:00:00.000Z`,
            slotType: "full_day",
          })),
        }),
      });
    });
    await page.route("**/api/contact", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto("/miguel");
    await page.getByTestId("portfolio-section").getByRole("button", { name: /Inspect / }).first().click();
    await page.getByRole("button", { name: /Book a piece like this/i }).click();
    await expect(page.getByTestId("booking-drawer")).toBeVisible();
    await expect(page.getByTestId("pinned-reference-pill")).toBeVisible();

    // Step 1 → placement + continue (tier may be preselected from piece)
    const step1 = page.getByTestId("booking-step-1");
    await step1.getByRole("button", { name: "Forearm", exact: true }).click();
    const fullDay = step1.getByRole("button", { name: /^Full Day/ });
    if (await fullDay.count()) await fullDay.click();
    await page.getByRole("button", { name: /Next: Pick Your Date/i }).click();

    // Step 2 → flexible or pick date
    await page.getByTestId("booking-step-2").getByRole("switch", { name: /flexible on dates/i }).click();
    await page.getByRole("button", { name: /Next: Idea & Contact/i }).click();

    // Step 3 → brief + submit
    const step3 = page.getByTestId("booking-step-3");
    await step3.getByLabel(/Your Tattoo Idea/i).fill("A piece like this");
    await step3.getByLabel(/Full Name/i).fill("Test Client");
    await step3.getByLabel(/^Email/i).fill("client@example.test");

    const contactPromise = page.waitForRequest(
      (req) => req.url().includes("/api/contact") && req.method() === "POST"
    );
    await page.getByRole("button", { name: /Send Consultation Request/i }).click();
    const contactReq = await contactPromise;
    const payload = contactReq.postDataJSON() as {
      artistSlug?: string;
      pinnedReference?: { title?: string; imageUrl?: string };
      flexibleDates?: boolean;
    };
    expect(payload.artistSlug).toBe("miguel");
    expect(payload.flexibleDates).toBe(true);
    expect(payload.pinnedReference?.imageUrl ?? "").toMatch(/\/portfolio\//);
    await expect(page.getByText(/Request sent/i)).toBeVisible();
  });
});
