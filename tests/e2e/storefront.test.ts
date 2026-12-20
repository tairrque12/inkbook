import { test, expect } from "@playwright/test";

test("artist storefront has navigable sections, real artwork and a working gallery", async ({ page }) => {
  await page.goto("/miguel");
  await expect(page.getByRole("heading", { name: "Miguel", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Open dates" })).toBeVisible();
  const first = page.getByTestId("portfolio-section").getByRole("button", { name: /View .* details/ }).first();
  await first.click();
  await expect(page.getByRole("dialog", { name: "Tattoo details" })).toBeVisible();
  await page.getByRole("button", { name: "Close tattoo details" }).click();
  await expect(page.getByRole("dialog", { name: "Tattoo details" })).not.toBeVisible();
  await expect(first).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});
