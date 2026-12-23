"use client";

import Link from "next/link";
import { upcomingOpenDates } from "@/lib/homepage-availability";
import { formatNextOpenDate } from "@/lib/piece-caption";
import { useLiveAvailability } from "./[slug]/useLiveAvailability";

/** The artist's next real openings, straight from their calendar. */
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

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-open">
          <span className="h-2 w-2 rounded-full bg-open" aria-hidden />
          Books open
        </span>
        {upcoming.map((iso) => (
          <span key={iso} className="text-[15px] tabular-nums text-ink">
            {formatNextOpenDate(iso)}
          </span>
        ))}
      </div>
      <Link href={`/${slug}`} className="btn btn-primary">
        Book with {name}
      </Link>
    </div>
  );
}
