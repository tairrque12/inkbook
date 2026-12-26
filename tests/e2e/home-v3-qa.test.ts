import { test, expect } from "@playwright/test";

/**
 * Option C homepage QA assertions across 375 / 390 / 1440.
 * Screenshots are captured by slice2-obsidian into
 * /cursor/stores/bot/inkbook-home-v3/pr-screenshots/.
 */
const VIEWPORTS = [
  { width: 375, height: 812, label: "375" },
  { width: 390, height: 844, label: "390" },
  { width: 1440, height: 900, label: "1440" },
] as const;

async function assertNoBrokenImages(page: import("@playwright/test").Page) {
  // Lazy images below the fold are not "broken" while still loading.
  // Scroll each into view, wait for load/decode, then require a real bitmap.
  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    for (const img of imgs) {
      img.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (!(img.complete && img.naturalWidth > 0)) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          window.setTimeout(done, 10000);
        });
      }
      if (typeof img.decode === "function") {
        try {
          await img.decode();
        } catch {
          // decode() rejects for failed images; the naturalWidth check catches that
        }
      }
    }
    window.scrollTo(0, 0);
  });

  const broken = await page.evaluate(() => {
    const imgs = Array.from(document.images);
    return imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src || img.alt || "(unknown)");
  });
  expect(broken, `Broken images: ${broken.join(", ")}`).toEqual([]);
}

async function assertTouchTargets(page: import("@playwright/test").Page) {
  const tooSmall = await page.evaluate(() => {
    const selectors = [
      "nav a",
      "nav button",
      '[data-ctas] a',
      'form[role="search"] button',
      '[aria-label="Filter by city or style"] button',
    ];
    const nodes = selectors.flatMap((sel) =>
      Array.from(document.querySelectorAll<HTMLElement>(sel))
    );
    return nodes
      .filter((el) => {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        return rect.height < 44;
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return `${el.tagName}:${(el.textContent || el.getAttribute("aria-label") || "")
          .trim()
          .slice(0, 40)} h=${Math.round(rect.height)}`;
      });
  });
  expect(tooSmall, `Touch targets < 44px: ${tooSmall.join("; ")}`).toEqual([]);
}

for (const vp of VIEWPORTS) {
  test.describe(`Option C QA @ ${vp.label}px`, () => {
    test(`overflow, fold CTAs, touch targets, images`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.route("**/api/auth/me", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ authenticated: false }),
        });
      });

      await page.goto("/");
      await page.waitForSelector('h1');
      await page.waitForTimeout(500);

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

      const primary = page
        .getByRole("link", { name: /^start a tattoo$/i })
        .first();
      const secondary = page
        .getByRole("link", { name: /i'm an artist, claim my page/i })
        .first();
      await expect(primary).toBeVisible();
      await expect(primary).toHaveAttribute("href", "/artists");
      await expect(secondary).toBeVisible();
      await expect(secondary).toHaveAttribute("href", "/signup");

      const primaryBox = await primary.boundingBox();
      const secondaryBox = await secondary.boundingBox();
      expect(primaryBox).toBeTruthy();
      expect(secondaryBox).toBeTruthy();
      expect(primaryBox!.y + primaryBox!.height).toBeLessThanOrEqual(vp.height);
      expect(secondaryBox!.y + secondaryBox!.height).toBeLessThanOrEqual(vp.height);

      await assertTouchTargets(page);
      await assertNoBrokenImages(page);
    });
  });
}

test("a name typed on the home page is waiting on the sign-up form", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your artist name").fill("Rosa Vega");
  await expect(page.getByText("ink-book.com/rosa-vega")).toBeVisible();
  await page.getByRole("button", { name: "Claim it" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.locator('input[value="Rosa Vega"]')).toBeVisible();
});

test("reduced motion gets the story as still panels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator('[data-stage="still"]')).toBeVisible();
  await expect(page.locator('img[src^="/home/step-"]')).toHaveCount(5);
  await assertNoBrokenImages(page);
});

/** The page declines software WebGL, which is all a test browser has. Let it run anyway. */
async function allowSoftware3D(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: object) {
      return real.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof real;
  });
}

/**
 * Words in full view, no colour swept over them, nothing set by script. Checked by effect
 * rather than by [style], because WebKit can keep an empty style attribute after a removal.
 */
async function assertNothingLeftOfThe3D(page: import("@playwright/test").Page) {
  const left = () =>
    page.evaluate(() => {
      const all = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
      return {
        words: all("[data-words]").length,
        faded: all("[data-words]").filter((el) => getComputedStyle(el).opacity !== "1").length,
        swept: all("[data-sweep]").filter((el) => getComputedStyle(el).visibility !== "hidden").length,
        inline: all("[data-words], [data-sweep]").filter((el) => el.style.length > 0).length,
      };
    });
  await expect.poll(left).toEqual({ words: 5, faded: 0, swept: 0, inline: 0 });
}

test("losing the 3D context mid-visit leaves a clean still page", async ({ page }) => {
  await allowSoftware3D(page);
  await page.goto("/");
  // Without WebGL the page is already still, and there is no context to lose.
  await expect(page.locator('[data-stage="live"], [data-stage="still"]')).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, window.innerHeight * 4);
  });
  await page.locator(".stage canvas").dispatchEvent("webglcontextlost");
  await expect(page.locator('[data-stage="still"]')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  await assertNothingLeftOfThe3D(page);
});

test("3D that breaks while starting leaves a clean still page", async ({ page }) => {
  await allowSoftware3D(page);
  await page.addInitScript(() => {
    for (const name of ["drawElements", "drawArrays", "deleteTexture"] as const) {
      WebGL2RenderingContext.prototype[name] = () => {
        // The first draw into the page itself, as opposed to preparation, happens once the canvas is sized.
        if (document.querySelector<HTMLCanvasElement>(".stage canvas")!.width !== 300) throw new Error("GPU gone");
      };
    }
  });
  await page.goto("/");
  await expect(page.locator('[data-stage="still"]')).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  await assertNothingLeftOfThe3D(page);
  await expect(page.locator('img[src^="/home/step-"]')).toHaveCount(5);
});
