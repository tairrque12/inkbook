import { describe, expect, it } from "vitest";
import {
  buildRollingMonths,
  formatMonthTabLabel,
  formatOpenDateChip,
  resolveOpenDates,
  slotDateKeys,
} from "./live-availability";

describe("live-availability helpers", () => {
  it("extracts unique sorted YYYY-MM-DD keys from slot startsAt values", () => {
    expect(
      slotDateKeys([
        { startsAt: "2026-12-28T10:00:00.000Z" },
        { startsAt: "2026-12-22T10:00:00.000Z" },
        { startsAt: "2026-12-22T18:00:00.000Z" },
        { startsAt: "bad" },
      ])
    ).toEqual(["2026-12-22", "2026-12-28"]);
  });

  it("formats month tabs and open-date chips", () => {
    expect(formatMonthTabLabel(2026, 11)).toBe("Dec '26");
    expect(formatMonthTabLabel(2027, 0)).toBe("Jan '27");
    expect(formatOpenDateChip("2027-01-05")).toMatch(/Jan 5/);
  });

  it("builds exactly 4 rolling months with live open counts and never invents dates", () => {
    const from = new Date(2026, 11, 19); // Dec 19, 2026
    const months = buildRollingMonths(
      ["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06", "2025-01-01"],
      from,
      4
    );
    expect(months).toHaveLength(4);
    expect(months.map((m) => m.label)).toEqual(["Dec '26", "Jan '27", "Feb '27", "Mar '27"]);
    expect(months[0].openCount).toBe(2);
    expect(months[1].openDates).toEqual(["2027-01-05", "2027-01-06"]);
    expect(months[2].openCount).toBe(0);
    expect(months[3].openCount).toBe(0);
  });

  it("resolveOpenDates: live empty wins over mock (admin set 0 dates)", () => {
    expect(
      resolveOpenDates({
        live: true,
        liveDates: [],
        mockFallback: ["2026-12-22", "2026-12-28"],
      })
    ).toEqual({ dates: [], syncedLive: true });
  });

  it("resolveOpenDates: live slots render exactly — no merge with mock", () => {
    expect(
      resolveOpenDates({
        live: true,
        liveDates: ["2027-02-10"],
        mockFallback: ["2026-12-22", "2026-12-28"],
      })
    ).toEqual({ dates: ["2027-02-10"], syncedLive: true });
  });

  it("resolveOpenDates: offline/unreachable falls back to mock only", () => {
    expect(
      resolveOpenDates({
        live: false,
        liveDates: [],
        mockFallback: ["2026-12-22"],
      })
    ).toEqual({ dates: ["2026-12-22"], syncedLive: false });
  });

  it("resolveOpenDates: while loading, do not flash stale mock dates", () => {
    expect(
      resolveOpenDates({
        live: null,
        liveDates: [],
        mockFallback: ["2026-12-22"],
      })
    ).toEqual({ dates: [], syncedLive: false });
  });
});
