/** Homepage live-availability display helpers — never invent dates. */

const DAY_MS = 24 * 60 * 60 * 1000;

function parseIsoDate(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const parsed = new Date(`${isoDate}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function todayKey(from: Date): string {
  return [
    from.getFullYear(),
    String(from.getMonth() + 1).padStart(2, "0"),
    String(from.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Upcoming open dates from today forward, capped — never invents. */
export function upcomingOpenDates(
  openDates: Iterable<string>,
  limit = 4,
  from: Date = new Date()
): string[] {
  const key = todayKey(from);
  return Array.from(new Set(openDates))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= key)
    .sort()
    .slice(0, Math.max(0, limit));
}

/** True when the next open date falls within `withinDays` calendar days of `from`. */
export function isOpenWithinDays(
  isoDate: string,
  withinDays: number,
  from: Date = new Date()
): boolean {
  const target = parseIsoDate(isoDate);
  if (!target || withinDays < 0) return false;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(start.getTime() + withinDays * DAY_MS);
  const t = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return t >= start && t <= end;
}

/**
 * Live availability pill on the featured artist mosaic.
 * Uses the next real open date when present; falls back to "Booking open".
 */
export function formatAvailabilityBadge(options: {
  openDates: string[];
  cityShort: string;
  from?: Date;
}): string {
  const from = options.from ?? new Date();
  const city = options.cityShort.trim();
  const next = upcomingOpenDates(options.openDates, 1, from)[0];
  if (next && isOpenWithinDays(next, 7, from)) {
    return city ? `Open This Week · ${city}` : "Open This Week";
  }
  if (next || options.openDates.length > 0) {
    return city ? `Booking open · ${city}` : "Booking open";
  }
  return city ? `Booking open · ${city}` : "Booking open";
}

/** Hero card next-open line: "Tue Dec 22" (no comma). */
export function formatHeroNextOpen(isoDate: string): string | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const weekday = parsed.toLocaleDateString("en-US", { weekday: "short" });
  const month = parsed.toLocaleDateString("en-US", { month: "short" });
  const day = parsed.getDate();
  return `${weekday} ${month} ${day}`;
}

/** Portfolio strip date chip: weekday+day / month. */
export function formatPortfolioDateChip(isoDate: string): {
  weekdayDay: string;
  month: string;
} | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const weekday = parsed.toLocaleDateString("en-US", { weekday: "short" });
  const month = parsed.toLocaleDateString("en-US", { month: "short" });
  return {
    weekdayDay: `${weekday} ${parsed.getDate()}`,
    month,
  };
}

/** Short city label from "Austin, TX" → "Austin". */
export function cityShortName(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return "";
  const beforeComma = trimmed.split(",")[0]?.trim() ?? trimmed;
  return beforeComma;
}

/** Instagram handle from profile URL or raw handle. */
export function instagramHandle(instagram: string | undefined | null): string | null {
  if (!instagram?.trim()) return null;
  const value = instagram.trim();
  const match = value.match(/instagram\.com\/([^/?#]+)/i);
  const raw = match?.[1] ?? value.replace(/^@/, "");
  if (!raw || raw === "www") return null;
  return `@${raw}`;
}
