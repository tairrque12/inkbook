export function localDateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function upcomingDateKeys(dates: Iterable<string>, today = localDateKey(new Date())) {
  return Array.from(new Set(dates)).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today).sort();
}

export function UpcomingDates({ dates, selectedDate, onSelect }: {
  dates: string[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}) {
  if (!dates.length) return null;
  return (
    <div className="mb-8">
      <p className="mb-3 text-sm font-medium text-ink">Next available dates</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {dates.slice(0, 4).map(date => {
          const parsed = new Date(date + "T12:00:00");
          const chosen = selectedDate === date;
          return (
            <button type="button" key={date} onClick={() => onSelect(date)}
              aria-label={`Request ${date}`} aria-pressed={chosen}
              className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-md border p-3 transition-colors ${chosen ? "border-stencil bg-stencil text-white" : "border-ink/15 bg-sheet text-ink hover:border-stencil"}`}>
              <span className="text-xs ">{parsed.toLocaleDateString("en-US", { weekday: "short" })}</span>
              <span className="text-3xl font-medium tabular-nums">{parsed.getDate()}</span>
              <span className="text-xs ">{parsed.toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-graphite">Dates are subject to artist approval. Selecting a date does not reserve it.</p>
    </div>
  );
}
