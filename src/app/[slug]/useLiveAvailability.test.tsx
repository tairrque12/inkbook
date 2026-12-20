// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useLiveAvailability } from "./useLiveAvailability";

afterEach(() => vi.unstubAllGlobals());

describe("useLiveAvailability", () => {
  it("uses live API slots exclusively — including empty (never masks with mock)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ live: true, slots: [] }),
      })
    );

    const { result } = renderHook(() =>
      useLiveAvailability("miguel", ["2026-12-22", "2026-12-28"])
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.syncedLive).toBe(true);
    expect(result.current.openDates).toEqual([]);
    expect(fetch).toHaveBeenCalledWith("/api/availability/miguel");
  });

  it("renders admin-written dates from /api/availability identically", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          live: true,
          slots: [
            { id: "1", startsAt: "2027-02-10T10:00:00.000Z", endsAt: "2027-02-10T18:00:00.000Z", slotType: "full_day" },
            { id: "2", startsAt: "2027-03-01T10:00:00.000Z", endsAt: "2027-03-01T18:00:00.000Z", slotType: "full_day" },
          ],
        }),
      })
    );

    const { result } = renderHook(() =>
      useLiveAvailability("miguel", ["2026-12-22"])
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.syncedLive).toBe(true);
    expect(result.current.openDates).toEqual(["2027-02-10", "2027-03-01"]);
  });

  it("falls back to mock only when live is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ live: false, slots: [] }),
      })
    );

    const { result } = renderHook(() =>
      useLiveAvailability("miguel", ["2026-12-22", "2026-12-28"])
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.syncedLive).toBe(false);
    expect(result.current.openDates).toEqual(["2026-12-22", "2026-12-28"]);
  });
});
