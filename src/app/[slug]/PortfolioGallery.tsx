"use client";

import Image from "next/image";
import type { PortfolioItem } from "@/lib/mock-artists";
import { pieceDisplayTitle, pieceSubtitle } from "@/lib/piece-caption";

export function PortfolioGallery({
  items,
  onInspect,
}: {
  items: PortfolioItem[];
  onInspect: (index: number, opener: HTMLButtonElement) => void;
}) {
  if (items.length === 0) {
    return (
      <div
        id="work"
        data-testid="portfolio-section"
        className="rounded-xl border border-dashed border-bone/15 bg-elevated px-5 py-12 text-center"
      >
        <p className="font-serif text-xl text-bone">No portfolio photos yet</p>
        <p className="mt-2 text-sm text-stone">
          Selected work will appear here once the artist uploads pieces.
        </p>
      </div>
    );
  }

  return (
    <section id="work" data-testid="portfolio-section">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-[19px] font-medium text-bone">Selected Work</h2>
        <span className="text-[11.5px] text-stone">Tap to inspect or book similar</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {items.map((item, index) => {
          const title = pieceDisplayTitle(item);
          const subtitle = pieceSubtitle(item);
          const label = title ? `Inspect ${title}` : `Inspect portfolio piece ${index + 1}`;
          const isLastOdd = items.length % 2 === 1 && index === items.length - 1;

          return (
            <article
              key={item.id}
              className={`overflow-hidden rounded-xl border border-bone/10 bg-elevated ${
                isLastOdd ? "col-span-2 grid grid-cols-[140px_1fr] items-center" : ""
              }`}
            >
              <button
                type="button"
                onClick={(event) => onInspect(index, event.currentTarget)}
                aria-label={label}
                className="group block w-full text-left"
              >
                <span
                  className={`relative block overflow-hidden bg-[#101012] ${
                    isLastOdd ? "aspect-[4/4.2] h-full min-h-[140px]" : "aspect-[4/5]"
                  }`}
                >
                  <Image
                    src={item.imageUrl}
                    alt={title || "Tattoo portfolio piece"}
                    fill
                    sizes={isLastOdd ? "(max-width: 640px) 140px, 180px" : "(max-width: 640px) 50vw, 280px"}
                    className="object-cover object-[center_20%] transition-transform duration-500 motion-safe:group-hover:scale-105"
                  />
                  <span
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-canvas/80 text-bone"
                    aria-hidden
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                    </svg>
                  </span>
                </span>
                <span className={`block ${isLastOdd ? "px-3.5 py-3.5" : "px-2.5 py-2.5"}`}>
                  {title && (
                    <span
                      className={`block font-semibold leading-snug text-bone ${
                        isLastOdd ? "mb-1.5 text-sm" : "mb-0.5 text-[12.5px]"
                      }`}
                    >
                      {title}
                    </span>
                  )}
                  {subtitle && <span className="block text-[11px] text-stone">{subtitle}</span>}
                  {isLastOdd && (
                    <span className="mt-2 inline-block text-xs font-semibold text-champagne">
                      Inspect or book similar →
                    </span>
                  )}
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
