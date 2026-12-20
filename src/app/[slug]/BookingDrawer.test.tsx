// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { BookingDrawer } from "./BookingDrawer";
import type { PricingTier, PortfolioItem } from "@/lib/mock-artists";

const pricing: PricingTier[] = [
  {
    label: "Small",
    price: "$100",
    deposit: "$50",
    hours: "1–2 hours",
    description: "Small",
  },
  {
    label: "Full Day",
    price: "$800–$1,000",
    deposit: "$100",
    hours: "6+ hours",
    description: "Large",
  },
];

const pinned: PortfolioItem = {
  id: "p1",
  title: "Cross & Lion Forearm",
  style: "Realism",
  placement: "Forearm",
  imageUrl: "/portfolio/a.jpg",
  durationHours: 7,
};

vi.mock("./MultiMonthCalendar", () => ({
  MultiMonthCalendar: ({
    onSelectDate,
    openDates,
  }: {
    onSelectDate: (d: string) => void;
    openDates: string[];
  }) => (
    <div data-testid="multi-month-calendar">
      <button type="button" onClick={() => onSelectDate(openDates[0] ?? "2026-12-22")}>
        Pick open date
      </button>
    </div>
  ),
}));

describe("BookingDrawer", () => {
  const onClose = vi.fn();
  const onSelectDate = vi.fn();
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onClose.mockReset();
    onSelectDate.mockReset();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    HTMLElement.prototype.focus = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderDrawer(overrides: Partial<ComponentProps<typeof BookingDrawer>> = {}) {
    return render(
      <BookingDrawer
        open
        onClose={onClose}
        artistName="Miguel"
        artistSlug="miguel"
        location="Austin, TX"
        pricing={pricing}
        openDates={["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"]}
        syncedLive
        pinnedReference={pinned}
        selectedDate={null}
        onSelectDate={onSelectDate}
        now={new Date("2026-12-19T12:00:00")}
        {...overrides}
      />
    );
  }

  it("renders Step 1 with pinned ref, placement chips, tiers, and estimate strip", () => {
    renderDrawer();
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText(/Step 1 of 3/i)).toBeVisible();
    expect(screen.getByRole("heading", { name: /Scope & Estimate/i })).toBeVisible();
    expect(screen.getByTestId("pinned-reference-pill")).toHaveTextContent(/Inspired by/i);
    expect(screen.getByText(/Cross & Lion Forearm/i)).toBeVisible();
    expect(screen.getByRole("button", { name: "Forearm" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Full Day/i })).toBeVisible();
    expect(screen.getByText(/Estimated Total/i)).toBeVisible();
    expect(screen.getByRole("button", { name: /Next: Pick Your Date/i })).toBeDisabled();
    expect(screen.getByText(/Select a session size to see your estimate/i)).toBeVisible();
    expect(screen.getByRole("navigation", { name: /Booking steps/i })).toHaveTextContent(/1\.\s*Scope/);
  });

  it("requires placement + tier before continuing to Step 2", () => {
    renderDrawer({ pinnedReference: null, initialPlacement: null, initialTier: null });
    fireEvent.click(screen.getByRole("button", { name: "Forearm" }));
    expect(screen.getByText(/Select a session size to see your estimate/i)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Full Day/i }));
    expect(screen.getByText(/Estimated Total/i).parentElement).toHaveTextContent(/\$800–\$1,000/);
    expect(screen.getByText(/Forearm · Full Day · \$800–\$1,000/)).toBeVisible();
    const next = screen.getByRole("button", { name: /Next: Pick Your Date/i });
    expect(next).not.toBeDisabled();
    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: /Pick Your Date/i })).toBeVisible();
    expect(screen.getByTestId("booking-step-2")).toBeVisible();
    expect(screen.getByText(/Tap an open date or toggle Flexible to continue/i)).toBeVisible();
  });

  it("shows a preserved date pill on Step 1 and jumps to Step 2 from Change", () => {
    renderDrawer({
      selectedDate: "2026-12-22",
      initialDate: "2026-12-22",
      initialPlacement: "Forearm",
      initialTier: pricing[1],
    });
    expect(screen.getByTestId("date-confirmation-pill")).toHaveTextContent(
      /Date selected: Tue, Dec 22/i
    );
    expect(screen.getByRole("button", { name: /Next: Confirm Tue, Dec 22/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Change date/i }));
    expect(screen.getByTestId("booking-step-2")).toBeVisible();
  });

  it("lets the labeled stepper jump back to a completed step", () => {
    renderDrawer({
      initialStep: 3,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
    });
    fireEvent.click(screen.getByRole("button", { name: /Back to step 1: Scope/i }));
    expect(screen.getByTestId("booking-step-1")).toBeVisible();
    expect(screen.getByTestId("date-confirmation-pill")).toHaveTextContent(/Flexible dates/i);
  });

  it("supports I'm flexible on dates and advances to Step 3", () => {
    renderDrawer({
      initialStep: 2,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
    });
    const toggle = screen.getByRole("switch", { name: /flexible on dates/i });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("button", { name: /Next: Idea & Contact/i }));
    expect(screen.getByRole("heading", { name: /Idea, Refs & Details/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Edit$/i })).toBeVisible();
  });

  it("Escape closes the drawer and restores focus to the trigger", () => {
    const btn = document.createElement("button");
    document.body.appendChild(btn);
    const restoreFocusRef = { current: btn };
    const focusSpy = vi.spyOn(btn, "focus");
    const { rerender } = renderDrawer({ restoreFocusRef });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    rerender(
      <BookingDrawer
        open={false}
        onClose={onClose}
        artistName="Miguel"
        artistSlug="miguel"
        openDates={[]}
        selectedDate={null}
        onSelectDate={onSelectDate}
        restoreFocusRef={restoreFocusRef}
      />
    );
    expect(focusSpy).toHaveBeenCalled();
    btn.remove();
  });

  it("submits Step 3 payload with placement, sessionTier, flexibleDates, pinnedReference", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    renderDrawer({
      initialStep: 3,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
      selectedDate: null,
    });

    fireEvent.change(screen.getByLabelText(/Your Tattoo Idea/i), {
      target: { value: "Black & grey lion" },
    });
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: "Alex Client" },
    });
    fireEvent.change(screen.getByLabelText(/^Email/i), {
      target: { value: "alex@example.test" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Consultation Request/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls.find((c) => String(c[0]).includes("/api/contact"))!;
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).toMatchObject({
      artistSlug: "miguel",
      placement: "Forearm",
      flexibleDates: true,
      idea: "Black & grey lion",
      name: "Alex Client",
      email: "alex@example.test",
    });
    expect(body.sessionTier).toMatch(/Full Day/);
    expect(body.pinnedReference).toMatchObject({
      title: "Cross & Lion Forearm",
      imageUrl: "/portfolio/a.jpg",
    });
    await expect(screen.findByText(/Request sent/i)).resolves.toBeVisible();
    const recap = screen.getByTestId("booking-confirmation");
    expect(recap).toHaveTextContent(/Miguel/);
    expect(recap).toHaveTextContent(/Flexible dates/);
    expect(recap).toHaveTextContent(/Forearm/);
    expect(recap).toHaveTextContent(/Full Day/);
    expect(recap).toHaveTextContent(/alex@example.test/);
    expect(recap).toHaveTextContent(/What happens next/i);
    expect(recap).toHaveTextContent(/No payment today/i);
  });

  it("shows accessible inline validation when Step 3 fields are missing", () => {
    renderDrawer({
      initialStep: 3,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Consultation Request/i }));
    expect(screen.getByText(/Please describe your tattoo idea/i)).toHaveAttribute("role", "alert");
    expect(screen.getByText(/Please enter your full name/i)).toHaveAttribute("role", "alert");
    expect(screen.getByText(/Please enter your email/i)).toHaveAttribute("role", "alert");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows honest empty pricing fallback without inventing tiers", () => {
    renderDrawer({ pricing: [], pinnedReference: null });
    expect(screen.getByText(/Pricing hasn't been published yet/i)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Forearm" }));
    expect(screen.getByRole("button", { name: /Next: Pick Your Date/i })).not.toBeDisabled();
  });

  it("renders upload previews only from blob: object URLs", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/preview-1");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    renderDrawer({
      initialStep: 3,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
      selectedDate: null,
    });

    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], "ref.jpg", {
      type: "image/jpeg",
    });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    const preview = await screen.findByAltText("Upload 1");
    expect(preview.getAttribute("src") ?? "").toContain("blob:http://localhost/preview-1");
  });

  it("ignores a stale submit after the drawer is closed and reopened", async () => {
    let resolveContact: ((value: { ok: boolean; json: () => Promise<unknown> }) => void) | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveContact = resolve;
        })
    );

    const { rerender } = renderDrawer({
      initialStep: 3,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
      selectedDate: null,
    });

    fireEvent.change(screen.getByLabelText(/Your Tattoo Idea/i), {
      target: { value: "Black & grey lion" },
    });
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: "Alex Client" },
    });
    fireEvent.change(screen.getByLabelText(/^Email/i), {
      target: { value: "alex@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Consultation Request/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    const closedProps = {
      onClose,
      artistName: "Miguel",
      artistSlug: "miguel",
      location: "Austin, TX",
      pricing,
      openDates: ["2026-12-22"],
      syncedLive: true,
      pinnedReference: pinned,
      selectedDate: null,
      onSelectDate,
      now: new Date("2026-12-19T12:00:00"),
      initialStep: 3 as const,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
    };
    rerender(<BookingDrawer open={false} {...closedProps} />);
    rerender(<BookingDrawer {...closedProps} open />);

    resolveContact?.({
      ok: true,
      json: async () => ({ success: true }),
    });

    await waitFor(() => {
      expect(screen.queryByText(/Request sent/i)).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Your Tattoo Idea/i)).toHaveValue("");
  });
});

