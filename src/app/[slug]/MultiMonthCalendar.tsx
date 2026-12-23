"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildRollingMonths,
  formatOpenDateChip,
} from "@/lib/live-availability";
import { localDateKey } from "./UpcomingDates";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export interface MultiMonthCalendarProps {
  artistName: string;
  location?: string;
  openDates: string[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  onRequestFlexible?: () => void;
  syncedLive?: boolean;
  loading?: boolean;
  error?: boolean;
  /** Anchor "today" for tests / SSR stability */
  now?: Date;
  /** Compact chrome for embedding inside BookingDrawer Step 2 */
  embedded?: boolean;
}

function timezoneHint(location?: string): string | null {
  const city = location?.trim();
  if (!city) return null;
  if (/austin/i.test(city)) return "Austin, TX (CST)";
  return city;
}

export function MultiMonthCalendar({
  artistName,
  location,
  openDates,
  selectedDate,
  onSelectDate,
  onRequestFlexible,
  syncedLive = false,
  loading = false,
  error = false,
  now = new Date(),
  embedded = false,
}: MultiMonthCalendarProps) {
  const todayKey = localDateKey(now);
  const openSet = useMemo(() => new Set(openDates.filter((d) => d >= todayKey)), [openDates, todayKey]);
  const months = useMemo(() => buildRollingMonths(openSet, now, 4), [openSet, now]);

  const initialIndex = useMemo(() => {
    const withOpen = months.findIndex((m) => m.openCount > 0);
    return withOpen >= 0 ? withOpen : 0;
  }, [months]);

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [initialIndex]);
  const active = months[Math.min(activeIndex, months.length - 1)] ?? months[0];

  const previewMonth = useMemo(() => {
    // Prefer the next month that has open dates after the active month; else month+1 in the window
    const after = months.slice(activeIndex + 1);
    const withOpen = after.find((m) => m.openCount > 0);
    return withOpen ?? months[Math.min(activeIndex + 1, months.length - 1)] ?? null;
  }, [months, activeIndex]);

  const laterMonths = months.slice(2);
  // Labels are already short-form (e.g. "Feb '27") from formatMonthTabLabel.
  const planningLabel = laterMonths.map((m) => m.label).join(" or ");

  const firstDow = new Date(active.year, active.month, 1).getDay();
  const daysInMonth = new Date(active.year, active.month + 1, 0).getDate();
  const tz = timezoneHint(location);

  return (
    <div className="flex flex-col gap-4" data-testid="multi-month-calendar">
      <section
        aria-label="Open calendar"
        className={
          embedded
            ? "rounded-md border border-line bg-sheet px-3 py-3 sm:px-4"
            : "rounded-md border border-line bg-sheet px-3 py-4 sm:px-4"
        }
      >
        {!embedded && (
          <>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold text-ink">Open Calendar</h2>
              {syncedLive && (
                <span className="text-xs font-semibold text-stencil">
                  Synced Live
                </span>
              )}
            </div>
            <p className="mb-3.5 text-[13px] leading-relaxed text-graphite">
              Updated live from {artistName}&apos;s calendar — browse months ahead to plan around work
              &amp; healing.
            </p>
          </>
        )}
        {embedded && syncedLive && (
          <p className="mb-2.5 text-right text-xs font-semibold text-stencil">
            Synced live{tz ? ` · ${tz.replace(/\s*\(.*\)\s*$/, "")}` : ""}
          </p>
        )}

        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-graphite">
            Loading availability…
          </p>
        ) : error ? (
          <p role="status" className="py-8 text-center text-sm text-graphite">
            Availability could not be loaded. You can still request a consultation below.
          </p>
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Select month"
              className="mb-3.5 grid grid-cols-4 gap-1.5"
            >
              {months.map((m, i) => {
                const activeTab = i === activeIndex;
                const has = m.openCount > 0;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab}
                    onClick={() => setActiveIndex(i)}
                    className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 text-xs font-semibold transition-colors ${
                      activeTab
                        ? "border-stencil bg-stencil/10 text-ink"
                        : has
                          ? "border-line bg-sheet text-ink"
                          : "border-line bg-sheet text-graphite"
                    }`}
                  >
                    <span>{m.label}</span>
                    <span
                      className={`text-xs font-semibold ${
                        has || activeTab ? "text-stencil" : "text-graphite"
                      }`}
                    >
                      {has ? `${m.openCount} open` : "Upcoming"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[15px] font-bold text-ink">
                {MONTH_FULL[active.month]} {active.year}
              </span>
              {tz && <span className="text-[13px] text-graphite">{tz}</span>}
            </div>

            <div
              className="grid grid-cols-7 gap-0.5 text-center"
              data-testid="calendar-grid"
              aria-label={`${MONTH_FULL[active.month]} ${active.year} calendar`}
            >
              {DAY_LABELS.map((d) => (
                <div
                  key={d}
                  className="pb-1.5 text-xs font-semibold text-graphite"
                >
                  {d}
                </div>
              ))}
              {Array.from({ length: firstDow }).map((_, i) => (
                <div key={`blank-${i}`} aria-hidden className="h-11" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                const dateStr = `${active.year}-${String(active.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isPast = dateStr < todayKey;
                const isToday = dateStr === todayKey;
                const isOpen = openSet.has(dateStr);
                const isSelected = selectedDate === dateStr;

                if (isOpen && !isPast) {
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      aria-label={`${dateStr}${isSelected ? ", selected" : ", open"}`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectDate(dateStr)}
                      className={`relative flex h-11 flex-col items-center justify-center rounded-md text-[15px] font-bold ${
                        isSelected
                          ? "bg-stencil text-white"
                          : "border-[1.5px] border-stencil bg-sheet text-stencil"
                      }`}
                    >
                      {day}
                      {!isSelected && (
                        <span className="mt-0.5 h-1 w-1 rounded-md bg-stencil" aria-hidden />
                      )}
                    </button>
                  );
                }

                return (
                  <div
                    key={dateStr}
                    aria-hidden={!isToday}
                    aria-label={isToday ? `${dateStr}, today` : undefined}
                    className={`relative flex h-11 flex-col items-center justify-center rounded-md text-[15px] font-medium ${
                      isToday ? "font-semibold text-ink" : "text-graphite"
                    }`}
                  >
                    {day}
                    {isToday && (
                      <span className="mt-0.5 h-1 w-1 rounded-full bg-graphite" aria-hidden />
                    )}
                  </div>
                );
              })}
            </div>

            {!embedded && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-[13px] text-graphite">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-stencil" aria-hidden />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm border-[1.5px] border-stencil bg-sheet"
                    aria-hidden
                  />
                  Open slot
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-line" aria-hidden />
                  Booked / Closed
                </span>
              </div>
            )}

            {!loading && !error && openSet.size === 0 && (
              <p role="status" className="mt-3 text-center text-sm text-graphite">
                No dates currently open. You can still request a consultation with your preferred
                date.
              </p>
            )}
          </>
        )}
      </section>

      {previewMonth && !loading && !error && !embedded && (
        <section
          aria-label={`${MONTH_FULL[previewMonth.month]} ${previewMonth.year} open dates`}
          className="rounded-md border border-line bg-sheet px-4 py-3.5"
          data-testid="next-month-preview"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-ink">
              Next Month · {MONTH_FULL[previewMonth.month]} {previewMonth.year}
            </span>
            <span className="text-[13px] font-semibold text-stencil">
              {previewMonth.openCount > 0
                ? `${previewMonth.openCount} date${previewMonth.openCount === 1 ? "" : "s"} open`
                : "Upcoming"}
            </span>
          </div>

          {previewMonth.openDates.length > 0 ? (
            <div className="mb-2.5 grid grid-cols-2 gap-2">
              {previewMonth.openDates.map((date) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => onSelectDate(date)}
                  aria-label={`Select ${date}`}
                  className="flex min-h-[52px] flex-col justify-center rounded-md border-[1.5px] border-stencil bg-sheet px-3 py-2 text-left"
                >
                  <span className="text-[15px] font-bold text-ink">
                    {formatOpenDateChip(date)}
                  </span>
                  <span className="text-xs font-semibold text-stencil">Open · Select →</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mb-2.5 text-sm text-graphite">No open dates in this month yet.</p>
          )}

          <div className="flex min-h-11 items-center justify-between gap-2 border-t border-line pt-1 text-[13px] text-graphite">
            <span>Planning for {planningLabel}?</span>
            <button
              type="button"
              onClick={onRequestFlexible}
              className="inline-flex min-h-11 items-center text-[13px] font-semibold text-stencil"
            >
              Request flexible →
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
