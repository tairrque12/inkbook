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
    await expect(page.getByLabel("Artist or studio name")).toBeVisible();
    // Step 1 is email and name, with the page filling in beside it.
    await expect(page.getByLabel("Password")).toHaveCount(0);
    await page.getByLabel("Artist or studio name").fill("Rosa Vega");
    await expect(page.getByTestId("page-preview")).toContainText("ink-book.com/rosa-vega");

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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /Tattoo booking software, out of the DMs/i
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

  test("/artists arrives with the artists already in the page", async ({ page }) => {
    const html = await (await page.request.get("/artists")).text();
    expect(html).toContain('href="/miguel"');
    expect(html).toContain("Austin, TX");
    expect(html).not.toContain("Loading artists");

    // Still works with the API down: nothing is fetched for the list.
    await page.route("**/api/artists", (route) => route.abort());
    await page.goto("/artists");
    await expect(page.getByRole("link", { name: /miguel/i })).toBeVisible();
  });
});
