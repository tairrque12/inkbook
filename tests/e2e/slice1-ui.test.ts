import { test, expect } from "@playwright/test";

test.describe("Slice 1 — signup hydration, homepage copy, nav, artists", () => {
  test(" /signup has zero React #418 hydration / console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.goto("/signup");
    await expect(page.locator('input[autocomplete="name"]')).toBeVisible();
    await expect(
      page.locator("span").filter({ hasText: /^ink-book\.com\/$/ })
    ).toBeVisible();

    // Give hydration a beat, then assert no #418 / hydration mismatch noise
    await page.waitForTimeout(500);

    const hydrationNoise = consoleErrors.filter(
      (t) =>
        /#418\b/i.test(t) ||
        /hydrat/i.test(t) ||
        /did not match/i.test(t) ||
        /Text content does not match/i.test(t)
    );
    expect(hydrationNoise, `Unexpected console errors: ${consoleErrors.join("\n")}`).toEqual([]);
  });

  test("homepage shows Option C two-sided hero copy", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Book real tattoo artists/i
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Artists, get booked/i
    );
    await expect(page.locator("body")).not.toContainText("Live in 3 clicks");
    await expect(page.locator("body")).not.toContainText("Live in 6 quick steps");
  });

  test("signed-out header shows Find Artists, For Artists, Sign in without overflow at 375px", async ({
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

    await page.goto("/");
    const nav = page.getByRole("navigation", { name: /primary/i });
    await expect(nav.getByRole("link", { name: /^find artists$/i })).toHaveAttribute(
      "href",
      "/artists"
    );
    await expect(nav.getByRole("link", { name: /^for artists$/i })).toHaveAttribute(
      "href",
      "/tattoo-booking-software"
    );
    const signIn = nav.getByRole("link", { name: /^sign in$/i });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute("href", "/login");

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test("signed-out header stays clean at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated: false }),
      });
    });

    await page.goto("/");
    await expect(
      page.getByRole("navigation", { name: /primary/i }).getByRole("link", {
        name: /^sign in$/i,
      })
    ).toBeVisible();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test("/artists normalizes city display casing", async ({ page }) => {
    await page.route("**/api/artists", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            slug: "case-test",
            name: "Case Test",
            location: "austin, tx",
            styles: ["Realism"],
            bio: "",
          },
        ]),
      });
    });

    await page.goto("/artists");
    await expect(page.getByText("Austin, TX", { exact: true })).toBeVisible();
    // Regex is case-sensitive — ensure raw lowercase is not rendered
    await expect(page.getByText(/^austin, tx$/)).toHaveCount(0);
  });
});
