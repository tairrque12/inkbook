/** Draws public/og.png, the picture shown when a link to the site is shared. Needs the site on localhost:3000. */
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
await page.goto("http://localhost:3000/privacy");
await page.evaluate(async () => {
  document.body.innerHTML = `
    <div class="bg-paper" style="position:fixed;inset:0;overflow:hidden;z-index:99">
      <p class="font-display text-sun" style="position:absolute;left:56px;top:48px;font-size:312px;line-height:.86;-webkit-text-stroke:3px #000;paint-order:stroke;text-shadow:3px 4px #000,6px 8px #000,9px 12px #000">INKBOOK</p>
      <p style="position:absolute;left:60px;bottom:58px;font-size:62px;line-height:1.02;font-weight:800;letter-spacing:-.02em">Tattoo booking software,<br>out of the DMs.</p>
      <p class="bg-sun" style="position:absolute;right:0;bottom:0;padding:34px 44px;font-size:34px;font-weight:800;border:solid #000;border-width:4px 0 0 4px">ink-book.com</p>
    </div>`;
  await document.fonts.ready;
});
await page.waitForTimeout(400);
await page.screenshot({ path: "public/og.png" });
await browser.close();
