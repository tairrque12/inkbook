"use client";

import Image from "next/image";
import type { PortfolioItem } from "@/lib/mock-artists";
import { readyStencil } from "@/lib/stencil";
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
        className="rounded-md border border-dashed border-ink/25 bg-sheet px-5 py-12 text-center"
      >
        <p className="font-display text-xl text-ink">No portfolio photos yet</p>
        <p className="mt-2 text-sm text-graphite">
          Selected work will appear here once the artist uploads pieces.
        </p>
      </div>
    );
  }

  return (
    <section id="work" data-testid="portfolio-section">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold text-ink">Selected work</h2>
        <span className="text-sm text-graphite">Tap a piece to see its stencil, try it on or book similar</span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-5 md:gap-y-9">
        {items.map((item, index) => {
          const title = pieceDisplayTitle(item);
          const subtitle = pieceSubtitle(item);
          const label = title ? `Inspect ${title}` : `Inspect portfolio piece ${index + 1}`;
          const stencil = readyStencil(item.imageUrl);
          const widow = items.length % 2 === 1 && index === items.length - 1;
          return (
            <article key={item.id} className={widow ? "col-span-2 md:col-span-1" : ""}>
              <button
                type="button"
                onClick={(event) => onInspect(index, event.currentTarget)}
                aria-label={label}
                className="group block w-full text-left"
              >
                <span
                  className={`relative block overflow-hidden rounded-md bg-sheet md:aspect-[4/5] ${widow ? "aspect-[4/3]" : "aspect-[4/5]"}`}
                >
                  <Image
                    src={item.imageUrl}
                    alt={title || "Tattoo portfolio piece"}
                    fill
                    sizes="(max-width: 767px) 50vw, 420px"
                    className="object-cover"
                  />
                  {stencil && (
                    <span
                      aria-hidden
                      className="absolute inset-0 hidden bg-sheet transition-[clip-path] duration-500 ease-out [clip-path:inset(0_0_0_100%)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] [@media(hover:hover)]:block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- transparent linework */}
                      <img src={stencil} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </span>
                  )}
                </span>
                {title && <span className="mt-2.5 block text-[15px] font-semibold leading-snug text-ink">{title}</span>}
                {subtitle && <span className="mt-0.5 block text-sm text-graphite">{subtitle}</span>}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
