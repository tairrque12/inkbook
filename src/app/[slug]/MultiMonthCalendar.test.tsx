// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MultiMonthCalendar } from "./MultiMonthCalendar";

const NOW = new Date(2026, 11, 19); // Dec 19, 2026
const OPEN = ["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"];

describe("MultiMonthCalendar", () => {
  it("renders 4 rolling month tabs with open counts and a 7-column grid", () => {
    render(
      <MultiMonthCalendar
        artistName="Miguel"
        location="Austin, TX"
        openDates={OPEN}
        selectedDate="2026-12-22"
        onSelectDate={vi.fn()}
        syncedLive
        now={NOW}
      />
    );

    expect(screen.getByRole("heading", { name: "Open Calendar" })).toBeVisible();
    expect(screen.getByText(/Synced Live/i)).toBeVisible();
    expect(screen.getByRole("tab", { name: /Dec '26/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Dec '26/i })).toHaveTextContent("2 open");
    expect(screen.getByRole("tab", { name: /Jan '27/i })).toHaveTextContent("2 open");
    expect(screen.getByRole("tab", { name: /Feb '27/i })).toHaveTextContent("Upcoming");
    expect(screen.getByRole("tab", { name: /Mar '27/i })).toHaveTextContent("Upcoming");
    expect(screen.getByTestId("calendar-grid")).toBeVisible();
    expect(screen.getByText("Selected")).toBeVisible();
    expect(screen.getByText("Open slot")).toBeVisible();
    expect(screen.getByText("Booked / Closed")).toBeVisible();
    const selected = screen.getByRole("button", { name: /2026-12-22, selected/i });
    expect(selected.className).toMatch(/bg-\[#D4AF6A\]/);
    expect(selected.className).toMatch(/text-\[#0A0A0B\]/);
  });

  it("selects an open date and switches month tabs", () => {
    const onSelect = vi.fn();
    render(
      <MultiMonthCalendar
        artistName="Miguel"
        openDates={OPEN}
        selectedDate={null}
        onSelectDate={onSelect}
        now={NOW}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /2026-12-28/i }));
    expect(onSelect).toHaveBeenCalledWith("2026-12-28");

    fireEvent.click(screen.getByRole("tab", { name: /Jan '27/i }));
    expect(screen.getByRole("tab", { name: /Jan '27/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("January 2027")).toBeVisible();
  });

  it("renders Next Month Preview chips and never invents open dates when empty", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <MultiMonthCalendar
        artistName="Miguel"
        openDates={OPEN}
        selectedDate={null}
        onSelectDate={onSelect}
        onRequestFlexible={vi.fn()}
        now={NOW}
      />
    );

    expect(screen.getByTestId("next-month-preview")).toHaveTextContent(/January 2027/i);
    expect(screen.getByTestId("next-month-preview")).toHaveTextContent("2 dates open");
    fireEvent.click(screen.getByRole("button", { name: /Select 2027-01-05/i }));
    expect(onSelect).toHaveBeenCalledWith("2027-01-05");
    expect(screen.getByText(/Request flexible/i)).toBeVisible();

    rerender(
      <MultiMonthCalendar
        artistName="Miguel"
        openDates={[]}
        selectedDate={null}
        onSelectDate={onSelect}
        syncedLive
        now={NOW}
      />
    );
    expect(screen.getByText(/No dates currently open/i)).toBeVisible();
    expect(screen.queryByRole("button", { name: /2026-12-22/i })).not.toBeInTheDocument();
  });

  it("renders API dates identically across all 4 months — no stale mock merge", () => {
    // Admin wrote only Feb dates; Dec mock dates must not appear
    render(
      <MultiMonthCalendar
        artistName="Miguel"
        openDates={["2027-02-10", "2027-02-11"]}
        selectedDate={null}
        onSelectDate={vi.fn()}
        syncedLive
        now={NOW}
      />
    );
    expect(screen.getByRole("tab", { name: /Dec '26/i })).toHaveTextContent("Upcoming");
    expect(screen.getByRole("tab", { name: /Feb '27/i })).toHaveTextContent("2 open");
    expect(screen.queryByRole("button", { name: /2026-12-22/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Feb '27/i }));
    expect(screen.getByRole("button", { name: /2027-02-10/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /2027-02-11/i })).toBeVisible();
  });

  it("joins later month labels for planning copy without identity replace (CodeQL js/identity-replacement)", () => {
    render(
      <MultiMonthCalendar
        artistName="Miguel"
        openDates={OPEN}
        selectedDate={null}
        onSelectDate={vi.fn()}
        onRequestFlexible={vi.fn()}
        now={NOW}
      />
    );

    expect(screen.getByText(/Planning for Feb '27 or Mar '27\?/i)).toBeVisible();
  });
});
