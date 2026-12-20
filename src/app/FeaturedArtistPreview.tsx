"use client";

import Image from "next/image";
import Link from "next/link";
import { formatCityDisplay } from "@/lib/format-city";
import {
  cityShortName,
  formatAvailabilityBadge,
  formatHeroNextOpen,
  instagramHandle,
  upcomingOpenDates,
} from "@/lib/homepage-availability";
import { useLiveAvailability } from "./[slug]/useLiveAvailability";

export function FeaturedArtistPreview({
  name,
  slug,
  location,
  styles,
  instagram,
  minPriceLabel,
  mosaicImages,
  mockOpenDates,
}: {
  name: string;
  slug: string;
  location: string;
  styles: string[];
  instagram?: string;
  minPriceLabel: string;
  mosaicImages: string[];
  mockOpenDates?: string[];
}) {
  const { openDates, loading } = useLiveAvailability(slug, mockOpenDates);
  const upcoming = upcomingOpenDates(openDates, 4);
  const nextOpen = upcoming[0];
  const city = cityShortName(location);
  const badge = formatAvailabilityBadge({
    openDates: upcoming,
    cityShort: city,
  });
  const handle = instagramHandle(instagram);
  const primaryStyle = styles[0] ?? null;
  const nextLabel = nextOpen ? formatHeroNextOpen(nextOpen) : null;
  const monogram = name.trim().charAt(0).toUpperCase() || "?";

  const big = mosaicImages[0];
  const top = mosaicImages[1];
  const bottom = mosaicImages[2];

  return (
    <aside
      className="bg-elevated border border-hairline rounded-xl overflow-hidden"
      aria-label="Featured artist preview"
    >
      <div className="relative grid grid-cols-[1.3fr_1fr] grid-rows-[minmax(80px,1fr)_minmax(80px,1fr)] gap-1 p-1 lg:grid-rows-[140px_140px] lg:gap-1.5 lg:p-1.5">
        {big && (
          <div className="relative row-span-2 min-h-[160px] overflow-hidden rounded-[3px] bg-canvas">
            <Image
              src={big}
              alt={`${name} tattoo portfolio hero`}
              fill
              sizes="(max-width: 1024px) 60vw, 320px"
              className="object-cover object-[50%_40%]"
              priority
            />
          </div>
        )}
        {top && (
          <div className="relative min-h-[80px] overflow-hidden rounded-[3px] bg-canvas">
            <Image
              src={top}
              alt={`${name} portfolio piece 2`}
              fill
              sizes="(max-width: 1024px) 40vw, 200px"
              className="object-cover"
              priority
            />
          </div>
        )}
        {bottom && (
          <div className="relative min-h-[80px] overflow-hidden rounded-[3px] bg-canvas">
            <Image
              src={bottom}
              alt={`${name} portfolio piece 3`}
              fill
              sizes="(max-width: 1024px) 40vw, 200px"
              className="object-cover"
            />
          </div>
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 min-h-7 px-2.5 py-1 rounded-full bg-canvas/80 border border-champagne/45 text-bone text-xs font-semibold whitespace-nowrap">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] shrink-0"
            aria-hidden="true"
          />
          {loading && !upcoming.length ? "Booking open" : badge}
        </span>
      </div>

      <div className="p-3.5 sm:p-5 lg:px-[22px] lg:pb-5 grid gap-3">
        <div className="flex items-center gap-3">
          <span
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center bg-[#1B1B1F] border border-champagne/50 font-display text-2xl text-champagne shrink-0"
            aria-hidden="true"
          >
            {monogram}
          </span>
          <div className="min-w-0">
            <p className="font-display text-[26px] leading-none text-bone">{name}</p>
            <p className="text-stone text-[13px] mt-1 truncate">
              {[handle, formatCityDisplay(location), primaryStyle]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-sm text-stone">
          <span>
            From <b className="text-bone font-semibold">{minPriceLabel}</b>
          </span>
          {nextLabel ? (
            <span>
              Next open <b className="text-bone font-semibold">{nextLabel}</b>
            </span>
          ) : (
            <span>
              <b className="text-bone font-semibold">Booking open</b>
            </span>
          )}
        </div>

        <Link
          href={`/${slug}`}
          className="inline-flex items-center justify-center min-h-[52px] px-5 rounded bg-champagne text-canvas text-[15px] font-semibold hover:bg-champagne-hover transition-colors"
        >
          Book with {name}
        </Link>
      </div>
    </aside>
  );
}
