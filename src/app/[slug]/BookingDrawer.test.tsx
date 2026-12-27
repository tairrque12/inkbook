// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ComponentProps } from "react";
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
        pricing={pricing}
        openDates={["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"]}
        pinnedReference={pinned}
        selectedDate={null}
        onSelectDate={onSelectDate}
        now={new Date("2026-12-19T12:00:00")}
        {...overrides}
      />
    );
  }

  const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));
  const type = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it("asks for the idea first, with the piece they came from", () => {
    renderDrawer();
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("heading", { name: /What are you getting/i })).toBeVisible();
    expect(screen.getByTestId("pinned-reference-pill")).toHaveTextContent(/Cross & Lion Forearm/i);
    // A picked piece is an idea: no typing needed.
    next();
    expect(screen.getByTestId("booking-step-2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Forearm" })).toHaveAttribute("aria-pressed", "true");
  });

  it("takes “not sure yet” as an answer", () => {
    renderDrawer({ pinnedReference: null });
    fireEvent.click(screen.getByRole("switch", { name: /Not sure yet, open to Miguel/i }));
    next();
    expect(screen.getByTestId("booking-step-2")).toBeVisible();
  });

  it("says how to go on when the idea is empty", () => {
    renderDrawer({ pinnedReference: null });
    next();
    expect(screen.getByRole("alert")).toHaveTextContent(/Write a line, pick a piece/i);
    expect(screen.getByLabelText(/Your idea/i).focus).toHaveBeenCalled();
    type(/Your idea/i, "A lion");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    next();
    expect(screen.getByTestId("booking-step-2")).toBeVisible();
  });

  it("lets them start from a piece, or drop it", () => {
    const onPinPiece = vi.fn();
    const { unmount } = renderDrawer({ pinnedReference: null, pieces: [pinned], onPinPiece });
    fireEvent.click(screen.getByRole("button", { name: /Start from Cross & Lion/i }));
    expect(onPinPiece).toHaveBeenCalledWith(pinned);
    unmount();
    renderDrawer({ onPinPiece });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onPinPiece).toHaveBeenLastCalledWith(null);
  });

  it("says what is missing instead of a dead button", () => {
    renderDrawer({ initialStep: 2, pinnedReference: null });
    next();
    expect(screen.getByRole("alert")).toHaveTextContent(/Tap where it goes/i);
    fireEvent.click(screen.getByRole("button", { name: "Forearm" }));
    next();
    expect(screen.getByRole("alert")).toHaveTextContent(/Set a size or pick a session/i);
    fireEvent.click(screen.getByRole("button", { name: /^Full Day/ }));
    next();
    expect(screen.getByRole("heading", { name: "When?" })).toBeVisible();
    next();
    expect(screen.getByRole("alert")).toHaveTextContent(/Pick a day/i);
  });

  it("suggests a session from the size until they choose one", () => {
    renderDrawer({ initialStep: 2, initialTier: pricing[1] });
    const size = screen.getByLabelText(/Size in inches/i);
    fireEvent.change(size, { target: { value: "2" } });
    expect(screen.getByText(/2 in is usually a small/i)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Full Day/ }));
    fireEvent.change(size, { target: { value: "3" } });
    expect(screen.getByRole("button", { name: /^Full Day/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("lists only real open days and starts each step at the top", () => {
    const scrollTo = vi.fn();
    HTMLElement.prototype.scrollTo = scrollTo as never;
    renderDrawer({
      initialStep: 2,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      openDates: ["2026-12-01", "2026-12-22", "2027-01-05"],
    });
    next();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(screen.queryByRole("button", { name: /Dec 1$/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tue, Jan 5" }));
    expect(onSelectDate).toHaveBeenCalledWith("2027-01-05");
  });

  it("goes on without a day when none are open", () => {
    renderDrawer({ initialStep: 3, openDates: [] });
    expect(screen.getByText(/No open days listed/i)).toBeVisible();
    next();
    expect(screen.getByTestId("booking-step-4")).toBeVisible();
  });

  it("supports flexible dates and jumping back to an earlier step", () => {
    renderDrawer({ initialStep: 3, initialPlacement: "Forearm", initialTier: pricing[1] });
    const toggle = screen.getByRole("switch", { name: /flexible on dates/i });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    next();
    expect(screen.getByRole("heading", { name: /Who's asking/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Back to Idea/i }));
    expect(screen.getByTestId("booking-step-1")).toBeVisible();
  });

  it("keeps what they typed when the drawer is closed and reopened", () => {
    const props = {
      onClose,
      artistName: "Miguel",
      artistSlug: "miguel",
      pricing,
      openDates: ["2026-12-22"],
      selectedDate: null,
      onSelectDate,
      now: new Date("2026-12-19T12:00:00"),
    };
    const { rerender } = render(<BookingDrawer open {...props} />);
    type(/Your idea/i, "A koi");
    rerender(<BookingDrawer open={false} {...props} />);
    rerender(<BookingDrawer open {...props} />);
    expect(screen.getByLabelText(/Your idea/i)).toHaveValue("A koi");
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

  it("submits placement, sessionTier, flexibleDates, pinnedReference", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    renderDrawer({
      initialStep: 1,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
      selectedDate: null,
    });

    type(/Your idea/i, "Black & grey lion");
    next();
    next();
    next();
    type(/Your name/i, "Alex Client");
    type(/^Email/i, "alex@example.test");

    fireEvent.click(screen.getByRole("button", { name: /Send to Miguel/i }));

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
    await expect(screen.findByRole("heading", { name: /Miguel's got it/i })).resolves.toBeVisible();
    const recap = screen.getByTestId("booking-confirmation");
    expect(recap).toHaveTextContent(/Miguel/);
    expect(recap).toHaveTextContent(/Flexible/);
    expect(recap).toHaveTextContent(/Forearm/);
    expect(recap).toHaveTextContent(/Full Day/);
    expect(recap).toHaveTextContent(/alex@example.test/);
    expect(recap).toHaveTextContent(/Nothing to pay today/i);
  });

  it("reports the funnel: how they came in, each step, what was missing, and the send", async () => {
    const capture = vi.fn();
    (window as unknown as { posthog?: unknown }).posthog = { init: vi.fn(), register: vi.fn(), capture };
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    const { unmount } = renderDrawer({ entryPoint: "calendar_date", pinnedReference: null, selectedDate: "2026-12-22" });
    expect(screen.getByTestId("booking-choices")).toHaveTextContent("Tue, Dec 22");
    next();
    type(/Your idea/i, "Private words about my lion");
    next();
    fireEvent.click(screen.getByRole("button", { name: "Forearm" }));
    fireEvent.click(screen.getByRole("button", { name: /^Full Day/ }));
    next();
    next();
    type(/Your name/i, "Alex Client");
    type(/^Email/i, "alex@example.test");
    type(/^Instagram/i, "@alex.inks");
    fireEvent.click(screen.getByRole("button", { name: /Send to Miguel/i }));
    await screen.findByRole("heading", { name: /Miguel's got it/i });
    const body = JSON.parse((fetchMock.mock.calls.find((c) => String(c[0]).includes("/api/contact"))![1] as RequestInit).body as string);
    expect(body.message).toContain("Instagram: @alex.inks");
    unmount();

    const booking = capture.mock.calls.filter(([event]) => String(event).startsWith("booking_"));
    expect(booking[0]).toEqual(["booking_drawer_opened", { app: "inkbook", entry_point: "calendar_date", artist_slug: "miguel" }]);
    expect(booking).toContainEqual(["booking_validation_error", { app: "inkbook", step: "idea", field: "idea", artist_slug: "miguel" }]);
    expect(booking.filter(([e]) => e === "booking_step_completed").map(([, p]) => p.step)).toEqual(["idea", "body", "date", "contact"]);
    expect(booking).toContainEqual([
      "booking_request_submitted",
      { app: "inkbook", entry_point: "calendar_date", artist_slug: "miguel", is_flexible_date: false },
    ]);
    const closed = booking.filter(([e]) => e === "booking_drawer_closed");
    expect(closed).toHaveLength(1);
    expect(closed[0][1]).toMatchObject({ last_step: "contact", submitted: true });
    expect(closed[0][1].time_open_ms).toEqual(expect.any(Number));
    // Never what they typed.
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(/lion|Alex|example\.test/i);
    delete (window as unknown as { posthog?: unknown }).posthog;
  });

  it("shows inline errors for missing contact details", () => {
    renderDrawer({ initialPlacement: "Forearm", initialTier: pricing[1], initialFlexible: true });
    type(/Your idea/i, "A lion");
    next();
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: /Send to Miguel/i }));
    expect(screen.getByText(/Please enter your name/i)).toHaveAttribute("role", "alert");
    expect(screen.getByText(/Please enter your email/i)).toHaveAttribute("role", "alert");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows honest empty pricing fallback without inventing tiers", () => {
    renderDrawer({ initialStep: 2, pricing: [], pinnedReference: null });
    expect(screen.getByText(/hasn't listed prices/i)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Forearm" }));
    next();
    expect(screen.getByTestId("booking-step-3")).toBeVisible();
  });

  it("renders upload previews only from blob: object URLs", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/preview-1");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    renderDrawer({
      initialStep: 1,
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

  it("shows how a request went when the drawer was closed while sending", async () => {
    let resolveContact: ((value: { ok: boolean; json: () => Promise<unknown> }) => void) | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveContact = resolve;
        })
    );

    const { rerender } = renderDrawer({
      initialStep: 1,
      initialPlacement: "Forearm",
      initialTier: pricing[1],
      initialFlexible: true,
      selectedDate: null,
    });

    type(/Your idea/i, "Black & grey lion");
    next();
    next();
    next();
    type(/Your name/i, "Alex Client");
    type(/^Email/i, "alex@example.test");
    fireEvent.click(screen.getByRole("button", { name: /Send to Miguel/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    const closedProps = {
      onClose,
      artistName: "Miguel",
      artistSlug: "miguel",
      pricing,
      openDates: ["2026-12-22"],
      pinnedReference: pinned,
      selectedDate: null,
      onSelectDate,
      now: new Date("2026-12-19T12:00:00"),
      initialStep: 1 as const,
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

    expect(await screen.findByTestId("booking-confirmation")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender(<BookingDrawer open={false} {...closedProps} />);
    rerender(<BookingDrawer {...closedProps} open />);
    expect(screen.getByLabelText(/Your idea/i)).toHaveValue("");
  });

  it.each(["closed", "reopened"])("keeps everything and says so when a send fails while %s", async (failsWhile) => {
    let fail: (() => void) | undefined;
    fetchMock.mockImplementation(() => new Promise((_, reject) => (fail = () => reject(new Error("Offline")))));
    const props = { onClose, artistName: "Miguel", artistSlug: "miguel", openDates: [], selectedDate: null, onSelectDate, initialPlacement: "Forearm" };
    const { rerender } = render(<BookingDrawer open {...props} />);
    type(/Your idea/i, "A koi");
    next();
    next();
    next();
    type(/Your name/i, "Alex");
    type(/^Email/i, "alex@example.test");
    fireEvent.click(screen.getByRole("button", { name: /Send to Miguel/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    rerender(<BookingDrawer open={false} {...props} />);
    if (failsWhile === "closed") {
      await act(async () => fail?.());
    }
    rerender(<BookingDrawer open {...props} />);
    if (failsWhile === "reopened") fail?.();
    expect(await screen.findByText("Offline")).toBeVisible();
    expect(screen.getByLabelText(/Your name/i)).toHaveValue("Alex");
  });

  it("keeps the flexible choice and the size-based session on reopen", () => {
    function Page({ open }: { open: boolean }) {
      const [date, setDate] = useState<string | null>("2026-12-22");
      return (
        <BookingDrawer
          open={open}
          onClose={onClose}
          artistName="Miguel"
          artistSlug="miguel"
          pricing={pricing}
          openDates={["2026-12-22"]}
          pinnedReference={pinned}
          initialStep={2}
          initialTier={pricing[1]}
          initialDate={date}
          selectedDate={date}
          onSelectDate={setDate}
          now={new Date("2026-12-19T12:00:00")}
        />
      );
    }
    const { rerender } = render(<Page open />);
    fireEvent.change(screen.getByLabelText(/Size in inches/i), { target: { value: "2" } });
    next();
    expect(screen.getByRole("button", { name: "Tue, Dec 22" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("switch"));
    rerender(<Page open={false} />);
    rerender(<Page open />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("button", { name: /Back to Body/i }));
    expect(screen.getByRole("button", { name: /^Small/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("takes a session chosen again outside over the one worked out from the size", () => {
    const props = { onClose, artistName: "Miguel", artistSlug: "miguel", pricing, openDates: [], pinnedReference: pinned, selectedDate: null, onSelectDate, initialStep: 2 as const };
    const { rerender } = render(<BookingDrawer open {...props} initialTier={pricing[1]} />);
    fireEvent.change(screen.getByLabelText(/Size in inches/i), { target: { value: "2" } });
    rerender(<BookingDrawer open={false} {...props} initialTier={pricing[1]} />);
    rerender(<BookingDrawer open {...props} initialTier={{ ...pricing[1] }} />);
    expect(screen.getByRole("button", { name: /^Full Day/ })).toHaveAttribute("aria-pressed", "true");
  });
});
