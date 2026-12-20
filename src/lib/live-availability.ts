/** Shared helpers for live multi-month calendar + /api/availability sync. */

export interface AvailabilitySlotLike {
  startsAt: string;
}

export interface RollingMonth {
  year: number;
  month: number; // 0–11
  key: string; // YYYY-MM
  label: string; // e.g. Dec '26
  openCount: number;
  openDates: string[];
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** Extract unique YYYY-MM-DD keys from availability slot ISO timestamps. */
export function slotDateKeys(slots: AvailabilitySlotLike[]): string[] {
  const keys = slots
    .map((s) => {
      const raw = s.startsAt?.slice(0, 10) ?? "";
      return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    })
    .filter((d): d is string => Boolean(d));
  return Array.from(new Set(keys)).sort();
}

/** Format a month tab label: Dec '26 */
export function formatMonthTabLabel(year: number, month: number): string {
  const yy = String(year).slice(-2);
  return `${MONTH_SHORT[month]} '${yy}`;
}

/** Format a short open-date chip: Tue, Jan 5 */
export function formatOpenDateChip(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/**
 * Build exactly 4 rolling months starting from `from` (defaults to today).
 * Open dates are filtered per month — never invents dates.
 */
export function buildRollingMonths(
  openDates: Iterable<string>,
  from: Date = new Date(),
  count = 4
): RollingMonth[] {
  const todayKey = [
    from.getFullYear(),
    String(from.getMonth() + 1).padStart(2, "0"),
    String(from.getDate()).padStart(2, "0"),
  ].join("-");

  const upcoming = Array.from(new Set(openDates))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= todayKey)
    .sort();

  const months: RollingMonth[] = [];
  for (let offset = 0; offset < count; offset++) {
    const d = new Date(from.getFullYear(), from.getMonth() + offset, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const monthDates = upcoming.filter((date) => date.startsWith(prefix));
    months.push({
      year,
      month,
      key: prefix,
      label: formatMonthTabLabel(year, month),
      openCount: monthDates.length,
      openDates: monthDates,
    });
  }
  return months;
}

/**
 * Resolve which open-date list to show.
 * - live === true → use API slots exclusively (including empty — never mask with mock)
 * - live === false / unreachable → fall back to mock/offline dates only
 */
export function resolveOpenDates(options: {
  live: boolean | null;
  liveDates: string[];
  mockFallback?: string[];
}): { dates: string[]; syncedLive: boolean } {
  const { live, liveDates, mockFallback } = options;
  if (live === true) {
    return { dates: liveDates, syncedLive: true };
  }
  if (mockFallback && mockFallback.length >= 0 && live === false) {
    return { dates: mockFallback, syncedLive: false };
  }
  // Still loading (live === null) — show nothing rather than stale mock flash
  if (live === null) {
    return { dates: [], syncedLive: false };
  }
  return { dates: mockFallback ?? [], syncedLive: false };
}
