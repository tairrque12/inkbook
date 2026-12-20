import { test, expect } from "@playwright/test";

test("artist storefront has navigable sections, real artwork and a working gallery", async ({ page }) => {
  await page.goto("/miguel");
  await expect(page.getByRole("heading", { name: "Miguel", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Selected Work" })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Calendar & Pricing/i })).toBeVisible();

  const first = page.getByTestId("portfolio-section").getByRole("button", { name: /Inspect / }).first();
  await first.click();
  await expect(page.getByRole("dialog", { name: "Piece details" })).toBeVisible();
  await page.getByRole("button", { name: "Close piece viewer" }).click();
  await expect(page.getByRole("dialog", { name: "Piece details" })).not.toBeVisible();

  await page.getByRole("tab", { name: /Calendar & Pricing/i }).click();
  await expect(page.getByRole("heading", { name: "Open Calendar" })).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => innerWidth)
  );
});
