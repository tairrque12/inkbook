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

test.describe("Slice 5 — Guided 3-Step Booking Drawer", () => {
  test("mobile 390×844: Steps 1–3 screenshots + full flow submit + zero overflow", async ({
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
    await expect(page.getByRole("heading", { name: /Scope & Estimate/i })).toBeVisible();
    await expect(page.getByTestId("pinned-reference-pill")).toBeVisible();
    await expect(page.getByText(/Inspired by/i)).toBeVisible();

    // Ensure placement + Full Day selected for the estimate strip
    const step1Panel = page.getByTestId("booking-step-1");
    await step1Panel.getByRole("button", { name: "Forearm", exact: true }).click();
    await step1Panel.getByRole("button", { name: /^Full Day/ }).click();
    await expect(page.getByText(/Estimated Total/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Next: Pick Your Date/i })).toBeVisible();
    await expect(page.getByRole("navigation", { name: /Booking steps/i })).toBeVisible();

    const step1 = await capture(page, "booking-step1-390.png");
    expect(step1.scrollWidth).toBeLessThanOrEqual(step1.innerWidth);

    await page.getByRole("button", { name: /Next: Pick Your Date/i }).click();
    await expect(page.getByRole("heading", { name: /Pick Your Date/i })).toBeVisible();
    const step2Panel = page.getByTestId("booking-step-2");
    await expect(step2Panel.getByTestId("multi-month-calendar")).toBeVisible();
    await expect(step2Panel.getByRole("switch", { name: /flexible on dates/i })).toBeVisible();
    await expect(step2Panel.getByText(/doesn't lock it yet/i)).toBeVisible();

    // Pick a live date inside the drawer calendar (for the Step 2 screenshot)
    const openDay = step2Panel.getByTestId("calendar-grid").getByRole("button", { name: /2026-12-22/i });
    if (await openDay.count()) {
      await openDay.click();
      await expect(openDay).toHaveAttribute("aria-pressed", "true");
      await expect(openDay).toHaveCSS("background-color", "rgb(69, 39, 160)");
      await expect(openDay).toHaveCSS("color", "rgb(255, 255, 255)");
    }

    const step2 = await capture(page, "booking-step2-390.png");
    expect(step2.scrollWidth).toBeLessThanOrEqual(step2.innerWidth);

    // Toggle flexible and continue (re-query after screenshot)
    const flex = page.getByTestId("booking-step-2").getByRole("switch", { name: /flexible on dates/i });
    await expect(flex).toBeVisible();
    if ((await flex.getAttribute("aria-checked")) !== "true") {
      await flex.click();
    }
    await page.getByRole("button", { name: /Next: Idea & Contact/i }).click();

    const step3Panel = page.getByTestId("booking-step-3");
    await expect(page.getByRole("heading", { name: /Idea, Refs & Details/i })).toBeVisible();
    await expect(step3Panel.getByText(/What happens next/i)).toBeVisible();
    await expect(step3Panel.getByRole("button", { name: /^Edit$/i })).toBeVisible();
    await expect(page.getByText(/No payment today/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Send Consultation Request/i })).toBeVisible();

    const step3 = await capture(page, "booking-step3-390.png");
    expect(step3.scrollWidth).toBeLessThanOrEqual(step3.innerWidth);

    await page.getByRole("button", { name: /Send Consultation Request/i }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();

    await step3Panel.getByLabel(/Your Tattoo Idea/i).fill("Black and grey realism sleeve inspired by this piece");
    await step3Panel.getByLabel(/Full Name/i).fill("Test Client");
    await step3Panel.getByLabel(/^Email/i).fill("client@example.test");

    const contactPromise = page.waitForRequest(
      (req) => req.url().includes("/api/contact") && req.method() === "POST"
    );
    await page.getByRole("button", { name: /Send Consultation Request/i }).click();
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
    await expect(page.getByText(/Request sent/i)).toBeVisible();
    const recap = page.getByTestId("booking-confirmation");
    await expect(recap).toContainText("Miguel");
    await expect(recap).toContainText("Forearm");
    await expect(recap).toContainText("client@example.test");
    await expect(recap).toContainText(/What happens next/i);
    await expect(recap).toContainText(/No payment today/i);
  });

  test("mobile: Calendar date selection opens Step 1 with the date preserved", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAvailability(page);
    await page.goto("/miguel");
    await page.getByRole("tab", { name: /Calendar & Pricing/i }).click();
    await page.getByTestId("calendar-grid").getByRole("button", { name: /2026-12-22/i }).click();
    await expect(page.getByText(/Tue, Dec 22 selected/i)).toBeVisible();
    await page.getByRole("button", { name: /Continue to Scope & Estimate/i }).click();
    await expect(page.getByRole("heading", { name: /Scope & Estimate/i })).toBeVisible();
    await expect(page.getByTestId("date-confirmation-pill")).toContainText(/Date selected: Tue, Dec 22/i);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  });

  test("desktop 1440×900: Step 1 + Step 3 drawer framed without overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAvailability(page);
    await page.goto("/miguel");
    await page.waitForSelector('h1:text-is("Miguel")');

    await page.getByRole("button", { name: /Book with Miguel/i }).click();
    await expect(page.getByTestId("booking-drawer")).toBeVisible();
    const step1Panel = page.getByTestId("booking-step-1");
    await step1Panel.getByRole("button", { name: "Forearm", exact: true }).click();
    await step1Panel.getByRole("button", { name: /^Full Day/ }).click();

    const step1 = await capture(page, "booking-step1-1440.png");
    expect(step1.scrollWidth).toBeLessThanOrEqual(step1.innerWidth);

    // Frame check: dialog centered-ish, not clipped
    const box = await page.getByTestId("booking-drawer").boundingBox();
    expect(box).toBeTruthy();
    expect(box!.x).toBeGreaterThan(100);
    expect(box!.width).toBeLessThan(600);

    await page.getByRole("button", { name: /Next: Pick Your Date/i }).click();
    await page.getByTestId("booking-step-2").getByRole("switch", { name: /flexible on dates/i }).click();
    await page.getByRole("button", { name: /Next: Idea & Contact/i }).click();
    await expect(page.getByRole("heading", { name: /Idea, Refs & Details/i })).toBeVisible();

    const step3 = await capture(page, "booking-step3-1440.png");
    expect(step3.scrollWidth).toBeLessThanOrEqual(step3.innerWidth);
  });
});
