import { CanvasTexture, SRGBColorSpace } from "three";

export const INK = "#0b0b0c";
export const SUN = "#ffe14a";
export const SKY = "#62b2e8";
export const PAPER = "#ffffff";

export interface Fonts {
  display: string;
  body: string;
}

type Ctx = CanvasRenderingContext2D;

/** A canvas that goes on a surface in the scene. Draw in the given size; it is stored at `scale`. */
export function texture(w: number, h: number, draw: (c: Ctx) => void, scale = 1): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  draw(c);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Largest size, up to `max`, at which the text fits the width. */
function fit(c: Ctx, text: string, font: (px: number) => string, width: number, max: number): number {
  c.font = font(max);
  return Math.min(max, (max * width) / Math.max(1, c.measureText(text).width));
}

const PW = 768;
const PH = 1024;

export function pageTexture(draw: (c: Ctx) => void, scale: number) {
  return texture(
    PW,
    PH,
    (c) => {
      c.fillStyle = PAPER;
      c.fillRect(0, 0, PW, PH);
      draw(c);
    },
    scale
  );
}

export function drawings(f: Fonts) {
  const display = (px: number) => `900 ${px}px ${f.display}`;
  const body = (px: number, weight = 600) => `${weight} ${px}px ${f.body}`;
  const heading = (c: Ctx, lines: string[], x: number, y: number, size: number) => {
    c.fillStyle = INK;
    c.font = display(size);
    c.textBaseline = "alphabetic";
    lines.forEach((line, i) => c.fillText(line, x, y + i * size * 0.88));
  };

  return {
    /** Left: where the messages pile up. */
    messages(c: Ctx) {
      heading(c, ["MONDAY"], 60, 150, 92);
      c.fillStyle = "#d9e2e8";
      [
        [60, 210, 430],
        [280, 300, 428],
        [60, 390, 330],
        [340, 480, 368],
        [60, 570, 470],
        [240, 660, 468],
        [60, 750, 300],
        [300, 840, 408],
      ].forEach(([x, y, w]) => c.fillRect(x, y, w, 64));
    },
    /** Right: the one page they turn into. */
    brief(c: Ctx) {
      heading(c, ["THE BRIEF"], 60, 180, 138);
      const rows = [
        ["Idea", "Snake and peonies"],
        ["Where", "Left forearm"],
        ["Size", "7 inches"],
        ["Look", "Black & grey"],
        ["Day", "Flexible"],
      ];
      rows.forEach(([k, v], i) => {
        const y = 310 + i * 142;
        c.fillStyle = INK;
        c.fillRect(60, y - 56, PW - 120, 4);
        c.font = body(46, 600);
        c.textAlign = "left";
        c.fillText(k, 60, y + 18);
        c.font = body(52, 800);
        c.textAlign = "right";
        c.fillText(v, PW - 60, y + 18);
        c.textAlign = "left";
      });
    },
    spot(c: Ctx) {
      heading(c, ["LEFT", "FOREARM"], 60, 190, 156);
      c.fillStyle = INK;
      c.font = body(44, 600);
      c.fillText("Front, inner side", 60, 410);
    },
    size(c: Ctx) {
      heading(c, ["7 IN"], 250, 690, 230);
      c.fillStyle = INK;
      c.font = body(44, 600);
      c.fillText("Longer than a phone", 250, 765);
      for (let i = 0; i <= 28; i++) {
        const y = 110 + i * 28.7;
        c.fillRect(PW - 60 - (i % 4 ? 34 : 74), y, i % 4 ? 34 : 74, 5);
      }
    },
    month(c: Ctx) {
      heading(c, ["OPEN"], 60, 165, 140);
    },
    monthRight(c: Ctx) {
      heading(c, ["DAYS"], 60, 165, 140);
    },
    ticketLeft(c: Ctx) {
      c.fillStyle = INK;
      c.fillRect(60, 560, PW - 60, 380);
      c.fillStyle = SUN;
      c.font = display(168);
      c.fillText("TUESDAY", 104, 726);
      c.fillStyle = PAPER;
      c.font = body(50, 700);
      c.fillText("10am, about 5 hours", 108, 806);
      c.fillText("Left forearm, 7 in", 108, 876);
    },
    ticketRight(c: Ctx) {
      c.fillStyle = INK;
      c.fillRect(0, 560, PW - 60, 380);
      c.textAlign = "right";
      c.fillStyle = SUN;
      c.font = display(168);
      c.fillText("$600", PW - 108, 726);
      c.fillStyle = PAPER;
      c.font = body(50, 700);
      c.fillText("$100 deposit, paid", PW - 108, 806);
      c.fillText("Nothing left to ask", PW - 108, 876);
      c.textAlign = "left";
    },
    cover(c: Ctx, title: string, foot: string) {
      c.fillStyle = INK;
      c.fillRect(0, 0, PW, PH);
      c.strokeStyle = SUN;
      c.lineWidth = 10;
      c.strokeRect(52, 52, PW - 104, PH - 104);
      c.fillStyle = SUN;
      c.textBaseline = "alphabetic";
      // Up to three stacked lines, each filling the width.
      const words = title.toUpperCase().split(/\s+/).filter(Boolean).slice(0, 3);
      let y = 110;
      for (const word of words) {
        const px = fit(c, word, display, PW - 200, words.length > 2 ? 270 : 360);
        c.font = display(px);
        y += px * 0.8;
        c.fillText(word, 100, y);
        y += 36;
      }
      const px = fit(c, foot, (n) => body(n, 700), PW - 200, 46);
      c.font = body(px, 700);
      c.fillText(foot, 100, PH - 106);
    },
    bubble(c: Ctx, text: string, w: number, h: number, mine: boolean) {
      c.fillStyle = mine ? INK : PAPER;
      c.fillRect(0, 0, w, h);
      c.fillStyle = mine ? PAPER : INK;
      c.textBaseline = "middle";
      c.font = body(fit(c, text, (n) => body(n, 700), w - 60, 54), 700);
      c.fillText(text, 30, h / 2 + 3);
    },
    /** One 128px cell of the calendar sheet; without a number it is plain, for the sides of a block. */
    day(c: Ctx, col: number, row: number, bg: string, fg = "", n = 0) {
      const x = col * 128;
      const y = row * 128;
      c.fillStyle = bg;
      c.fillRect(x, y, 128, 128);
      if (!n) return;
      c.fillStyle = fg;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.font = display(104);
      c.fillText(String(n), x + 64, y + 102);
    },
  };
}
