// @vitest-environment jsdom
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UpcomingDates, upcomingDateKeys } from "./UpcomingDates";

describe("UpcomingDates", () => {
  it("deduplicates, sorts and omits past dates", () => {
    expect(upcomingDateKeys(["2027-01-05", "2026-12-18", "2026-12-22", "2027-01-05"], "2026-12-19"))
      .toEqual(["2026-12-22", "2027-01-05"]);
  });

  it("shows up to four dates and passes the selected date to the booking form", () => {
    const onSelect = vi.fn();
    render(<UpcomingDates dates={["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"]} selectedDate="2027-01-06" onSelect={onSelect}/>);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Request 2027-01-06" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Request 2027-01-05" }));
    expect(onSelect).toHaveBeenCalledWith("2027-01-05");
  });

  it("renders no false availability if there are no open dates", () => {
    render(<UpcomingDates dates={[]} selectedDate={null} onSelect={vi.fn()}/>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
