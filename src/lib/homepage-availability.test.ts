import { describe, expect, it } from "vitest";
import {
  cityShortName,
  formatAvailabilityBadge,
  formatHeroNextOpen,
  formatPortfolioDateChip,
  instagramHandle,
  isOpenWithinDays,
  upcomingOpenDates,
} from "./homepage-availability";

describe("homepage-availability helpers", () => {
  const from = new Date(2026, 11, 20); // Dec 20, 2026

  it("upcomingOpenDates filters past dates, sorts, and caps without inventing", () => {
    expect(
      upcomingOpenDates(
        ["2026-12-28", "2026-12-22", "2026-12-10", "2027-01-05", "bad", "2026-12-22"],
        4,
        from
      )
    ).toEqual(["2026-12-22", "2026-12-28", "2027-01-05"]);

    expect(upcomingOpenDates([], 4, from)).toEqual([]);
    expect(upcomingOpenDates(["2026-12-22"], 0, from)).toEqual([]);
  });

  it("isOpenWithinDays checks the next 7 calendar days inclusive", () => {
    expect(isOpenWithinDays("2026-12-22", 7, from)).toBe(true);
    expect(isOpenWithinDays("2026-12-27", 7, from)).toBe(true);
    expect(isOpenWithinDays("2026-12-28", 7, from)).toBe(false);
    expect(isOpenWithinDays("2026-12-19", 7, from)).toBe(false);
    expect(isOpenWithinDays("bogus", 7, from)).toBe(false);
  });

  it("formatAvailabilityBadge uses Open This Week when next date is within 7 days", () => {
    expect(
      formatAvailabilityBadge({
        openDates: ["2026-12-22", "2026-12-28"],
        cityShort: "Austin",
        from,
      })
    ).toBe("Open This Week · Austin");
  });

  it("formatAvailabilityBadge falls back to Booking open without inventing dates", () => {
    expect(
      formatAvailabilityBadge({
        openDates: ["2026-12-28"],
        cityShort: "Austin",
        from,
      })
    ).toBe("Booking open · Austin");

    expect(
      formatAvailabilityBadge({
        openDates: [],
        cityShort: "Austin",
        from,
      })
    ).toBe("Booking open · Austin");

    expect(
      formatAvailabilityBadge({
        openDates: [],
        cityShort: "",
        from,
      })
    ).toBe("Booking open");
  });

  it("formats hero next-open and portfolio date chips from real ISO dates", () => {
    expect(formatHeroNextOpen("2026-12-22")).toBe("Tue Dec 22");
    expect(formatHeroNextOpen("2027-01-05")).toBe("Tue Jan 5");
    expect(formatHeroNextOpen("nope")).toBeNull();

    expect(formatPortfolioDateChip("2026-12-22")).toEqual({
      weekdayDay: "Tue 22",
      month: "Dec",
    });
    expect(formatPortfolioDateChip("2027-01-06")).toEqual({
      weekdayDay: "Wed 6",
      month: "Jan",
    });
    expect(formatPortfolioDateChip("bad")).toBeNull();
  });

  it("derives city short name and instagram handle without fabricating", () => {
    expect(cityShortName("Austin, TX")).toBe("Austin");
    expect(cityShortName("  ")).toBe("");
    expect(instagramHandle("https://www.instagram.com/miguel_tattoos/")).toBe(
      "@miguel_tattoos"
    );
    expect(instagramHandle("@miguel_tattoos")).toBe("@miguel_tattoos");
    expect(instagramHandle("")).toBeNull();
    expect(instagramHandle(null)).toBeNull();
  });
});
