import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const ARTIFACT_DIR = "/cursor/stores/bot/inkbook-slice5/pr-screenshots";
const OPT_DIR = "/opt/cursor/artifacts/inkbook-slice5";
const FALLBACK_DIR = path.resolve(process.cwd(), "test-results/slice5-screenshots");
const AGENT_ARTIFACT_DIR = "/cursor/stores/self/inkbook-slice5/pr-screenshots";

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function capture(
  page: import("@playwright/test").Page,
  name: string
): Promise<{ path: string; scrollWidth: number; innerWidth: number }> {
  const dirs: string[] = [];
  for (const candidate of [ARTIFACT_DIR, OPT_DIR, AGENT_ARTIFACT_DIR, FALLBACK_DIR]) {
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

const LIVE_SLOTS = ["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"];

async function mockAvailability(page: import("@playwright/test").Page) {
  // The fixtures use fixed dates, so the browser clock is fixed too.
  await page.clock.setFixedTime(new Date("2026-12-19T12:00:00"));
  await page.route("**/api/availability/miguel", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        live: true,
        slots: LIVE_SLOTS.map((d, i) => ({
          id: `s5-${i}`,
          startsAt: `${d}T10:00:00.000Z`,
          endsAt: `${d}T18:00:00.000Z`,
          slotType: "full_day",
        })),
      }),
    });
  });
}

test.describe("Slice 5 — Guided booking", () => {
  test("mobile 390×844: every step + full flow submit + zero overflow", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAvailability(page);
    await page.route("**/api/contact", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });
    await page.route("**/api/contact/upload", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          url: "https://example.supabase.co/storage/v1/object/public/portfolio/consultation-refs/miguel/demo.jpg",
        }),
      });
    });

    await page.goto("/miguel");
    await page.waitForSelector('h1:text-is("Miguel")');

    // Open via piece sheet → pinned ref + tier
    await page.getByTestId("portfolio-section").getByRole("button", { name: /Inspect / }).first().click();
    await expect(page.getByRole("dialog", { name: "Piece details" })).toBeVisible();
    await page.getByRole("button", { name: /Book a piece like this/i }).click();

    const drawer = page.getByTestId("booking-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("aria-modal", "true");
    const next = page.getByRole("button", { name: "Next", exact: true });
    const shot = async (name: string) => {
      const size = await capture(page, name);
      expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth);
    };

    // 1. The idea
    await expect(page.getByRole("heading", { name: /What are you getting/i })).toBeVisible();
    await expect(page.getByTestId("pinned-reference-pill")).toContainText(/Starting from/i);
    await shot("booking-step1-390.png");
    // The piece they came from is enough to go on; dropping it says what's needed.
    await page.getByRole("button", { name: "Pick another", exact: true }).click();
    await next.click();
    await expect(page.getByTestId("booking-step-1").getByRole("alert")).toBeVisible();
    await expect(page.getByLabel("Your idea")).toBeFocused();
    await page.getByRole("button", { name: /^Start from / }).first().click();
    await page.getByLabel("Your idea").fill("Black and grey realism sleeve inspired by this piece");
    await next.click();

    // 2. Where and how big
    const body = page.getByTestId("booking-step-2");
    await body.getByRole("button", { name: "Forearm", exact: true }).click();
    await body.getByRole("button", { name: /^Full Day/ }).click();
    await shot("booking-step2-390.png");
    await page.getByTestId("booking-scroll").evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await next.click();

    // 3. When: starts at the top, open days only
    const when = page.getByTestId("booking-step-3");
    await expect(when).toBeVisible();
    expect(await page.getByTestId("booking-scroll").evaluate((el) => el.scrollTop)).toBe(0);
    await expect(when.getByText(/doesn't lock it/i)).toBeVisible();
    const day = when.getByRole("button", { name: "Tue, Dec 22" });
    await day.click();
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await shot("booking-step3-390.png");
    await when.getByRole("switch", { name: /flexible on dates/i }).click();
    await expect(day).toHaveAttribute("aria-pressed", "false");
    await next.click();

    // 4. Who
    await expect(page.getByRole("heading", { name: /Who's asking/i })).toBeVisible();
    await shot("booking-step4-390.png");
    await page.getByRole("button", { name: "Send to Miguel" }).click();
    await expect(page.getByLabel("Your name")).toBeFocused();
    await page.getByLabel("Your name").fill("Test Client");
    await page.getByLabel("Email").fill("client@example.test");

    const contactPromise = page.waitForRequest(
      (req) => req.url().includes("/api/contact") && req.method() === "POST"
    );
    await page.getByRole("button", { name: "Send to Miguel" }).click();
    const contactReq = await contactPromise;
    const payload = contactReq.postDataJSON() as {
      artistSlug?: string;
      placement?: string;
      flexibleDates?: boolean;
      pinnedReference?: { title?: string };
      sessionTier?: string;
    };
    expect(payload.artistSlug).toBe("miguel");
    expect(payload.placement).toBe("Forearm");
    expect(payload.flexibleDates).toBe(true);
    expect(payload.pinnedReference?.title).toBeTruthy();
    await expect(page.getByRole("heading", { name: /Miguel's got it/i })).toBeVisible();
    const recap = page.getByTestId("booking-confirmation");
    await expect(recap).toContainText("Miguel");
    await expect(recap).toContainText("Forearm");
    await expect(recap).toContainText("client@example.test");
    await expect(recap).toContainText(/Nothing to pay today/i);
  });

  test("mobile: a day picked on the calendar is still picked in the booking", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAvailability(page);
    await page.goto("/miguel");
    await page.getByRole("tab", { name: /Calendar & Pricing/i }).click();
    await page.getByTestId("calendar-grid").getByRole("button", { name: /2026-12-22/i }).click();
    await expect(page.getByRole("heading", { name: /What are you getting/i })).toBeVisible();
    await expect(page.getByTestId("booking-choices")).toContainText("Tue, Dec 22");
    await page.getByRole("switch", { name: /Not sure yet/i }).click();
    const next = page.getByRole("button", { name: "Next", exact: true });
    await next.click();
    await page.getByTestId("booking-step-2").getByRole("button", { name: "Forearm", exact: true }).click();
    await page.getByTestId("booking-step-2").getByRole("button", { name: /^Full Day/ }).click();
    await next.click();
    await expect(
      page.getByTestId("booking-step-3").getByRole("button", { name: "Tue, Dec 22" })
    ).toHaveAttribute("aria-pressed", "true");
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  });

  test("a pricing card tapped on the page stays picked all the way to the request", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAvailability(page);
    await page.route("**/api/contact", (route) => route.fulfill({ json: { success: true } }));
    await page.goto("/miguel");
    await page.getByRole("tab", { name: /Calendar & Pricing/i }).click();
    await page.getByRole("button", { name: /^Half Day/ }).click();
    await expect(page.getByTestId("booking-choices")).toContainText("Half Day");
    await page.getByRole("switch", { name: /Not sure yet/i }).click();
    const next = page.getByRole("button", { name: "Next", exact: true });
    await next.click();

    // Placement by typing instead of tapping the body.
    const body = page.getByTestId("booking-step-2");
    await body.locator("#placement-search").fill("calf");
    await body.getByTestId("placement-list").getByRole("button").first().click();
    await expect(body.getByRole("button", { name: /^Half Day/ })).toHaveAttribute("aria-pressed", "true");
    await next.click();
    await page.getByTestId("booking-step-3").getByRole("switch", { name: /flexible/i }).click();
    await next.click();

    await expect(page.getByTestId("booking-summary")).toContainText(/Miguel.*lower leg.*Flexible.*\$/i);
    await expect(
      page.getByText("No account needed. Nothing to pay today — the artist reviews your request first.")
    ).toBeVisible();
    await page.getByLabel("Your name").fill("Test Client");
    await page.getByLabel("Email").fill("client@example.test");
    const sent = page.waitForRequest((req) => req.url().endsWith("/api/contact") && req.method() === "POST");
    await page.getByRole("button", { name: "Send to Miguel" }).click();
    const payload = (await sent).postDataJSON();
    expect(payload.sessionTier).toMatch(/Half Day/);
    expect(payload.placement).toBe("Leg");
    expect(payload.brief).toMatchObject({ view: "back" });
    expect(payload.brief.zone).toMatch(/lower-leg|calf/);
  });

  test("desktop 1440×900: the ticket fills in beside the questions", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAvailability(page);
    await page.goto("/miguel");
    await page.waitForSelector('h1:text-is("Miguel")');

    await page.getByRole("button", { name: /Book with Miguel/i }).click();
    const ticket = page.getByTestId("booking-ticket");
    await expect(ticket).toBeVisible();
    await page.getByLabel("Your idea").fill("Koi with heavy black");
    await expect(ticket).toContainText("Koi with heavy black");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const body = page.getByTestId("booking-step-2");
    await body.getByRole("button", { name: "Forearm", exact: true }).click();
    await body.getByRole("button", { name: /^Full Day/ }).click();
    await expect(ticket).toContainText("Forearm");
    await expect(ticket).toContainText("$800–$1,000");

    const shot = await capture(page, "booking-step2-1440.png");
    expect(shot.scrollWidth).toBeLessThanOrEqual(shot.innerWidth);
  });
});
