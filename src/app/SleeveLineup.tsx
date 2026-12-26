import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { PortfolioItem } from "@/lib/mock-artists";
import { cutout, cutoutOrder, CUTOUT_SIZES } from "@/lib/stencil";

export interface Sleeve {
  id: string;
  /** Position in the artist's portfolio. */
  index: number;
  title: string;
  src: string;
}

export function lineupOf(portfolio: PortfolioItem[]): Sleeve[] {
  return portfolio
    .flatMap((item, index) => {
      const src = cutout(item.imageUrl);
      return src ? [{ id: item.id, index, title: item.title || "Tattoo", src }] : [];
    })
    .sort((a, b) => cutoutOrder(a.src) - cutoutOrder(b.src));
}

/** Font size, in vw, that makes a word fill the screen edge to edge. */
function fillWidth(word: string): number {
  const units = [...word.toUpperCase()].reduce((sum, ch) => sum + (/[I1.' ]/.test(ch) ? 0.5 : /[MW]/.test(ch) ? 1.35 : 1), 0);
  return Math.min(48, Math.round(1880 / units) / 10);
}

/** One giant word with real sleeves standing in front of it. Pick a sleeve to start from it. */
export function LineupHero({
  word,
  sleeves,
  href,
  onPick,
  aboveDock = false,
  children,
}: {
  word: string;
  sleeves: Sleeve[];
  href?: (id: string) => string;
  onPick?: (index: number, opener: HTMLButtonElement) => void;
  /** Leave room for the fixed booking bar. */
  aboveDock?: boolean;
  children: ReactNode;
}) {
  const inside = (s: Sleeve, i: number) => (
    // eslint-disable-next-line @next/next/no-img-element -- transparent cut-out, already sized
    <img
      loading={i > 1 ? "lazy" : undefined} // a phone shows two; the rest wait until they're near
      width={CUTOUT_SIZES[cutoutOrder(s.src)]?.[0]}
      height={CUTOUT_SIZES[cutoutOrder(s.src)]?.[1]}
      src={s.src}
      alt={s.title}
      draggable={false}
      className="h-full w-auto max-w-none"
    />
  );
  return (
    <section
      className={`relative flex max-h-[1100px] flex-col overflow-hidden ${aboveDock ? "h-[calc(100svh-140px)] min-h-[540px]" : "h-[calc(100svh-66px)] min-h-[600px]"}`}
    >
      <h1
        className="pointer-events-none absolute inset-x-0 top-[2.5%] whitespace-nowrap text-center font-display leading-[0.92] text-sun"
        style={{ fontSize: `${fillWidth(word)}vw` }}
      >
        {word}
      </h1>
      <ul
        aria-label="Pick a piece"
        className="relative mt-auto flex h-[74%] snap-x snap-proximity items-end gap-[5vw] overflow-x-auto overflow-y-hidden px-4 [scrollbar-width:none] lg:absolute lg:inset-x-0 lg:bottom-0 lg:h-[88%] lg:justify-center lg:gap-[3.2vw] lg:overflow-hidden lg:px-0"
      >
        {sleeves.map((s, i) => (
          <li
            key={s.id}
            className="h-[92%] shrink-0 snap-center lg:h-[min(96%,50vw)]"
            style={{ "--drop": `${[14, 20, 6, 17, 10][i % 5]}%` } as CSSProperties}
          >
            {href ? (
              <Link href={href(s.id)} className="sleeve block h-full">
                {inside(s, i)}
              </Link>
            ) : (
              <button type="button" className="sleeve block h-full" onClick={(e) => onPick?.(s.index, e.currentTarget)}>
                {inside(s, i)}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="relative z-10 flex flex-col sm:pointer-events-none sm:absolute sm:inset-x-8 sm:bottom-7 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:[&>*]:pointer-events-auto">
        {children}
      </div>
    </section>
  );
}
