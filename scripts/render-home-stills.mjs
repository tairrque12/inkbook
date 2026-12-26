// Re-renders public/home/*.webp from the 3D scene. Run after changing src/app/home:
//   npm run build && npx next start -p 3000   (in another terminal)
//   node scripts/render-home-stills.mjs
import { chromium } from "playwright";
import { rolldown } from "rolldown";
import sharp from "sharp";

const TITLE = "row.group.visible = away < 0.995";
const bundle = await rolldown({
  input: "src/app/home/scene.ts",
  plugins: [
    {
      name: "no-title", // the page draws its own title until the scene runs
      transform(code, id) {
        if (!id.endsWith("home/scene.ts")) return;
        if (!code.includes(TITLE)) throw new Error("scene.ts changed: update TITLE");
        return code.replace(TITLE, "row.group.visible = false");
      },
    },
  ],
});
const { output } = await bundle.generate({ format: "iife", name: "Book" });

const shots = [
  { name: "book", width: 1440, height: 900, scale: 1, at: 0 },
  { name: "book-tall", width: 390, height: 844, scale: 2, at: 0, small: true },
  ...[1, 2, 3, 4, 5].map((at) => ({ name: `step-${at}`, width: 1440, height: 900, scale: 1.5, at, trim: true })),
];

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const { name, width, height, scale, at, small = false, trim } of shots) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  // The page refuses software WebGL; here that is all there is, and time doesn't matter.
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return real.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
    };
  });
  await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>';
    document.body.className = "";
    document.documentElement.style.background = document.body.style.background = "transparent";
  });
  await page.addScriptTag({ content: `${output[0].code};window.Book=Book` });
  await page.evaluate(
    async ([t, isSmall]) => {
      const css = getComputedStyle(document.documentElement);
      const fonts = { display: css.getPropertyValue("--font-display"), body: css.getPropertyValue("--font-body") };
      await document.fonts.load(`900 40px ${fonts.display.split(",")[0]}`);
      await document.fonts.load(`700 40px ${fonts.body.split(",")[0]}`);
      const scene = await window.Book.createBookScene(document.querySelector("canvas"), fonts, isSmall);
      scene.seek(t);
      scene.setRunning(true);
    },
    [at, small]
  );
  await page.waitForTimeout(1500);
  const png = await page.screenshot({ omitBackground: true });
  const image = trim ? sharp(png).trim().resize({ width: 1100, withoutEnlargement: true }) : sharp(png);
  await image.webp({ quality: 82 }).toFile(`public/home/${name}.webp`);
  await page.close();
}
await browser.close();
