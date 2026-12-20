"use client";

import Link from "next/link";
import {
  formatPortfolioDateChip,
  upcomingOpenDates,
} from "@/lib/homepage-availability";
import { useLiveAvailability } from "./[slug]/useLiveAvailability";
import { ArrowIcon } from "./icons";

export function PortfolioOpenDatesBar({
  slug,
  name,
  mockOpenDates,
}: {
  slug: string;
  name: string;
  mockOpenDates?: string[];
}) {
  const { openDates } = useLiveAvailability(slug, mockOpenDates);
  const upcoming = upcomingOpenDates(openDates, 4);
  const chips = upcoming
    .map((d) => ({ iso: d, chip: formatPortfolioDateChip(d) }))
    .filter((x): x is { iso: string; chip: NonNullable<typeof x.chip> } =>
      Boolean(x.chip)
    );

  return (
    <div className="mt-[18px] bg-elevated border border-hairline rounded-xl p-4 grid gap-3.5 lg:flex lg:items-center lg:justify-between lg:gap-6 lg:px-[22px] lg:py-[18px]">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] tracking-[0.16em] uppercase text-stone font-bold mb-2">
          Next open dates ·{" "}
          <span className="text-[#4ADE80] normal-case tracking-normal">
            Books open
          </span>
        </p>
        {chips.length > 0 ? (
          <div className="grid grid-cols-4 gap-2">
            {chips.map(({ iso, chip }) => (
              <span
                key={iso}
                className="flex flex-col items-center justify-center min-h-14 px-1 py-1.5 border border-stone/50 rounded-md bg-canvas leading-tight"
              >
                <b className="text-sm font-bold text-bone">{chip.weekdayDay}</b>
                <span className="text-xs text-stone">{chip.month}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-bone text-sm font-medium">Booking open</p>
        )}
      </div>

      <div className="grid gap-1.5 lg:flex lg:items-center lg:gap-[18px]">
        <Link
          href={`/${slug}`}
          className="inline-flex items-center justify-center min-h-11 px-4 rounded bg-champagne text-canvas text-sm font-semibold hover:bg-champagne-hover transition-colors"
        >
          Book with {name}
        </Link>
        <Link
          href="/artists"
          className="inline-flex items-center justify-center gap-1.5 min-h-11 text-champagne font-semibold text-[15px] hover:text-champagne-hover transition-colors"
        >
          Browse Artists
          <ArrowIcon className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
