"use client";

import { useState } from "react";
import { captureArtistMilestone } from "@/lib/posthog";

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const DAY_LABELS = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function CalendarMonth({
  year,
  month,
  selected,
  onToggle,
}: {
  year: number;
  month: number;
  selected: Set<string>;
  onToggle: (date: string) => void;
}) {
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return (
    <div>
      <p className="text-ink text-sm font-medium mb-4 ">
        {MONTH_NAMES[month]} {year}
      </p>
      <div className="grid grid-cols-7 mb-1">
        {DAY_LABELS.map((d) => (
          <div key={d} className="text-center text-xs text-graphite py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const isPast = new Date(year, month, d) < todayMidnight;
          const isOn = selected.has(dateStr);

          let cls = "text-graphite cursor-default";
          if (!isPast) {
            cls = isOn
              ? "bg-sun text-ink font-bold cursor-pointer"
              : "text-graphite hover:bg-sheet cursor-pointer";
          }

          return (
            <button
              key={d}
              type="button"
              onClick={() => !isPast && onToggle(dateStr)}
              disabled={isPast}
              aria-label={dateStr}
              aria-pressed={isOn}
              className={`aspect-square flex items-center justify-center rounded text-[15px] min-h-[44px] transition-all select-none ${cls}`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AvailabilityEditor({
  slug,
  initialDates,
  onSaved,
}: {
  slug: string;
  initialDates: string[];
  onSaved?: (dates: string[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set(initialDates));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function toggleDate(date: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
    setSaved(false);
  }

  const now = new Date();
  const calMonths = [0, 1, 2, 3].map((offset) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch(`/api/artists/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available_dates: Array.from(selected) }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setSaved(true);
      if (selected.size > 0) captureArtistMilestone("artist_availability_set", slug);
      onSaved?.(Array.from(selected));
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-ink text-xl font-semibold mb-1">Availability</h2>
        <p className="text-graphite text-sm">
          Select the dates you&apos;re open for new bookings. These show on your public profile.
        </p>
      </div>

      <div className="flex items-center gap-4 text-xs text-graphite">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-sun inline-block" /> Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-sheet border border-line inline-block" /> Click to select
        </span>
      </div>

      {selected.size > 0 && (
        <p className="text-ink text-sm">
          {selected.size} date{selected.size !== 1 ? "s" : ""} marked available
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {calMonths.map(({ year, month }) => (
          <CalendarMonth
            key={`${year}-${month}`}
            year={year}
            month={month}
            selected={selected}
            onToggle={toggleDate}
          />
        ))}
      </div>

      {error && <p className="text-alarm text-xs">{error}</p>}
      {saved && <p className="text-open text-xs">Availability saved.</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="btn btn-primary self-start px-8"
      >
        {saving ? "Saving…" : "Save availability"}
      </button>
    </div>
  );
}
