"use client";

import { useCallback, useEffect, useState } from "react";
import { resolveOpenDates, slotDateKeys } from "@/lib/live-availability";

interface AvailableSlot {
  id: string;
  startsAt: string;
  endsAt: string;
  slotType: string;
}

export interface LiveAvailabilityState {
  /** Resolved open YYYY-MM-DD keys (live or mock fallback). */
  openDates: string[];
  /** True only when /api/availability returned live: true. */
  syncedLive: boolean;
  loading: boolean;
  error: boolean;
  refresh: () => void;
}

/**
 * Always reads `/api/availability/[slug]` (same bookings/slot source as `/admin`).
 * - live: true  → use API dates exclusively (including empty — never mask with mock)
 * - live: false / network failure → pure-mock/offline fallback only
 */
export function useLiveAvailability(
  slug: string,
  mockFallback?: string[]
): LiveAvailabilityState {
  const [live, setLive] = useState<boolean | null>(null);
  const [liveDates, setLiveDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);

    fetch(`/api/availability/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`availability ${res.status}`);
        const data = (await res.json()) as {
          slots?: AvailableSlot[];
          live?: boolean;
        };
        if (cancelled) return;
        const dates = slotDateKeys(data.slots ?? []);
        // Prefer explicit live flag; treat successful JSON without flag as live
        // only when the route affirms live === true. Missing/false → offline.
        const isLive = data.live === true;
        setLive(isLive);
        setLiveDates(dates);
        setError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLive(false);
        setLiveDates([]);
        setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, tick]);

  const resolved = resolveOpenDates({
    live: loading ? null : live,
    liveDates,
    mockFallback,
  });

  return {
    openDates: resolved.dates,
    syncedLive: resolved.syncedLive,
    loading,
    error: error && !resolved.syncedLive && resolved.dates.length === 0 && !mockFallback?.length,
    refresh,
  };
}
