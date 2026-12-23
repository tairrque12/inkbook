import Link from "next/link";
import type { PortfolioItem } from "@/lib/mock-artists";
import { cutout } from "@/lib/stencil";

export interface Sleeve {
  /** Position in the artist's portfolio. */
  index: number;
  title: string;
  src: string;
}

export function lineupOf(portfolio: PortfolioItem[]): Sleeve[] {
  return portfolio.flatMap((item, index) => {
    const src = cutout(item.imageUrl);
    return src ? [{ index, title: item.title || "Tattoo", src }] : [];
  });
}

/** Sleeves standing side by side, bleeding off the band top and bottom. Pick one to start from it. */
export function SleeveLineup({
  sleeves,
  onPick,
  href,
}: {
  sleeves: Sleeve[];
  onPick?: (index: number, opener: HTMLButtonElement) => void;
  href?: string;
}) {
  const item =
    "group flex h-full w-full flex-col outline-offset-[-2px]";
  const inside = (s: Sleeve) => (
    <>
      <span className="relative block min-h-0 flex-1 [overflow-x:visible] [overflow-y:clip]">
        {/* eslint-disable-next-line @next/next/no-img-element -- transparent cut-out, already sized */}
        <img
          src={s.src}
          alt=""
          className="absolute left-1/2 top-[-9%] h-[120%] w-auto max-w-none -translate-x-1/2 transition-transform duration-500 ease-out group-hover:scale-[1.06]"
        />
      </span>
      <span className="block border-t-2 border-ink py-3 pr-2 text-left text-[15px] font-bold leading-snug group-hover:underline">
        {s.title}
      </span>
    </>
  );
  return (
    <ul
      aria-label="Pick a piece"
      className="mt-6 flex h-[440px] snap-x scroll-pl-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mt-10 lg:h-[min(66vh,640px)] lg:overflow-visible"
    >
      {sleeves.map((s) => (
        <li key={s.src} className="h-full w-[46vw] shrink-0 snap-start sm:w-[28vw] lg:w-auto lg:flex-1">
          {href ? (
            <Link href={href} className={item}>
              {inside(s)}
            </Link>
          ) : (
            <button type="button" className={item} onClick={(e) => onPick?.(s.index, e.currentTarget)}>
              {inside(s)}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
