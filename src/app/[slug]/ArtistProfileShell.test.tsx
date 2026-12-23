// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ArtistProfileShell } from "./ArtistProfileShell";
import type { ArtistProfile } from "@/lib/mock-artists";

const artist: ArtistProfile = {
  slug: "miguel",
  name: "Miguel",
  location: "austin, tx",
  bio: "Specializing in realism.",
  styles: ["Realism", "Black & Grey"],
  instagram: "https://www.instagram.com/miguel_tattoos/",
  availableDates: ["2026-12-22", "2026-12-28"],
  pricing: [
    {
      label: "Full Day",
      price: "$800–$1,000",
      deposit: "$100",
      hours: "6+ hours",
      description: "Large pieces",
    },
  ],
  portfolio: [
    {
      id: "p1",
      title: "Portrait Study",
      style: "Realism",
      placement: "Forearm",
      durationHours: 7,
      imageUrl: "/a.jpg",
    },
  ],
};

vi.mock("./useLiveAvailability", () => ({
  useLiveAvailability: () => ({
    openDates: ["2026-12-22", "2026-12-28"],
    syncedLive: true,
    loading: false,
    error: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("./MultiMonthCalendar", () => ({
  MultiMonthCalendar: ({
    openDates,
    onSelectDate,
    syncedLive,
    onRequestFlexible,
  }: {
    openDates: string[];
    onSelectDate: (d: string) => void;
    syncedLive?: boolean;
    onRequestFlexible?: () => void;
  }) => (
    <div data-testid="multi-month-calendar">
      {syncedLive && <span>Synced Live</span>}
      <button type="button" onClick={() => onSelectDate(openDates[0])}>
        Pick {openDates[0]}
      </button>
      <button type="button" onClick={() => onRequestFlexible?.()}>
        Request flexible →
      </button>
      <div data-testid="calendar-grid">Browse calendar</div>
    </div>
  ),
}));

vi.mock("./PricingDeposits", () => ({
  PricingDeposits: ({
    artistName,
    onSelectTier,
  }: {
    artistName: string;
    onSelectTier?: (tier: { label: string; price: string }) => void;
  }) => (
    <div data-testid="pricing-deposits">
      <h2>Pricing &amp; Deposits</h2>
      <div data-testid="deposit-trust-box">No charge today — {artistName}</div>
      <button
        type="button"
        onClick={() =>
          onSelectTier?.({ label: "Full Day", price: "$800–$1,000" })
        }
      >
        Select Full Day
      </button>
    </div>
  ),
}));

vi.mock("./BookingDrawer", () => ({
  BookingDrawer: ({
    open,
    initialStep,
    initialFlexible,
    pinnedReference,
    selectedDate,
  }: {
    open: boolean;
    initialStep?: number;
    initialFlexible?: boolean;
    pinnedReference?: { title?: string } | null;
    selectedDate?: string | null;
  }) =>
    open ? (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="booking-drawer"
        aria-label={`Booking step ${initialStep ?? 1}`}
      >
        <span data-testid="drawer-step">{initialStep ?? 1}</span>
        {initialFlexible && <span data-testid="drawer-flexible">flexible</span>}
        {selectedDate && <span data-testid="drawer-date">{selectedDate}</span>}
        {pinnedReference ? (
          <div data-testid="pinned-ref">Pinned: {pinnedReference.title}</div>
        ) : (
          <div>Drawer open</div>
        )}
      </div>
    ) : null,
}));

vi.mock("./UpcomingDates", () => ({
  UpcomingDates: ({ dates }: { dates: string[] }) => (
    <div data-testid="upcoming-dates">{dates.join(",")}</div>
  ),
  localDateKey: (d: Date) =>
    [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(
      "-"
    ),
  upcomingDateKeys: (dates: Iterable<string>, today: string) =>
    Array.from(new Set(dates)).filter((d) => d >= today).sort(),
}));

vi.mock("./PaymentGrid", () => ({
  PaymentGrid: () => <div data-testid="payment-grid">Payments</div>,
}));

describe("ArtistProfileShell", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T12:00:00") });
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders Obsidian profile chrome: books-open pill, tabs, floating book bar", () => {
    render(<ArtistProfileShell artist={artist} />);
    expect(screen.getByRole("link", { name: "inkbook" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("heading", { name: /^Miguel$/ })).toBeVisible();
    expect(screen.getByText(/Austin, TX · Realism/i)).toBeVisible();
    expect(screen.getByText(/Books Open · 2 dates/i)).toBeVisible();
    expect(screen.getByRole("tab", { name: /Work \(1\)/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /Book with Miguel/i })).toBeVisible();
    expect(screen.getByText(/NEXT OPEN/i)).toBeVisible();
    expect(screen.getAllByText("Tue, Dec 22")[0]).toBeVisible();
  });

  it("renders viral artist-acquisition footer linking to tattoo booking software", () => {
    render(<ArtistProfileShell artist={artist} />);
    const viral = screen.getByRole("link", {
      name: /Tattoo artist\? Claim your free ink-book\.com link/i,
    });
    expect(viral).toHaveAttribute("href", "/tattoo-booking-software");
    expect(viral.className).toMatch(/min-h-11/);
  });

  it("opens BookingDrawer from floating Book CTA", () => {
    render(<ArtistProfileShell artist={artist} />);
    fireEvent.click(screen.getByRole("button", { name: /Book with Miguel/i }));
    expect(screen.getByTestId("booking-drawer")).toBeVisible();
    expect(screen.getByTestId("drawer-step")).toHaveTextContent("1");
  });

  it("Calendar & Pricing shows live MultiMonthCalendar, pricing, trust box, and date request opens Step 1", () => {
    render(<ArtistProfileShell artist={artist} />);
    fireEvent.click(screen.getByRole("tab", { name: /Calendar & Pricing/i }));
    expect(screen.getByTestId("multi-month-calendar")).toBeVisible();
    expect(screen.getByText(/Synced Live/i)).toBeVisible();
    expect(screen.getByTestId("pricing-deposits")).toBeVisible();
    expect(screen.getByTestId("deposit-trust-box")).toHaveTextContent(/No charge today/);
    expect(screen.getByTestId("profile-mini-header")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Pick 2026-12-22/i }));
    expect(screen.getByText(/Tue, Dec 22 selected/i)).toBeVisible();
    expect(screen.getByRole("button", { name: /Continue to Scope & Estimate/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Continue to Scope & Estimate/i }));
    expect(screen.getByTestId("booking-drawer")).toBeVisible();
    expect(screen.getByTestId("drawer-step")).toHaveTextContent("1");
    expect(screen.getByTestId("drawer-date")).toHaveTextContent("2026-12-22");
  });

  it("Request flexible opens drawer Step 1 with flexible flag", () => {
    render(<ArtistProfileShell artist={artist} />);
    fireEvent.click(screen.getByRole("tab", { name: /Calendar & Pricing/i }));
    fireEvent.click(screen.getByRole("button", { name: /Request flexible/i }));
    expect(screen.getByTestId("booking-drawer")).toBeVisible();
    expect(screen.getByTestId("drawer-step")).toHaveTextContent("1");
    expect(screen.getByTestId("drawer-flexible")).toBeVisible();
  });

  it("switches tabs and opens piece sheet from work", async () => {
    render(<ArtistProfileShell artist={artist} />);
    fireEvent.click(screen.getByRole("tab", { name: /About/i }));
    expect(screen.getByRole("heading", { name: /Meet Miguel/i })).toBeVisible();
    expect(screen.getAllByText(/Specializing in realism/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("tab", { name: /Work/i }));
    const opener = screen.getByRole("button", { name: /Inspect Portrait Study/i });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: /Piece details/i })).toBeVisible();
    expect(screen.getByText("1 / 1")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /close piece viewer/i }));
    expect(opener).toHaveFocus();
  });

  it("Book a piece like this opens drawer with pinned reference", () => {
    render(<ArtistProfileShell artist={artist} />);
    fireEvent.click(screen.getByRole("button", { name: /Inspect Portrait Study/i }));
    fireEvent.click(screen.getByRole("button", { name: /Book a piece like this/i }));
    expect(screen.getByTestId("booking-drawer")).toBeVisible();
    expect(screen.getByTestId("pinned-ref")).toHaveTextContent(/Portrait Study/);
  });
});
