// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingSection } from "./BookingSection";
import { localDateKey } from "./UpcomingDates";
import type { PortfolioItem } from "@/lib/mock-artists";

afterEach(() => vi.unstubAllGlobals());

const pinned: PortfolioItem = {
  id: "p1",
  imageUrl: "/a.jpg",
  title: "Portrait Study",
  style: "Realism",
  placement: "Forearm",
};

describe("storefront availability and consultation", () => {
  it("prefills the chosen date and submits it using the existing consultation API", async () => {
    const future = new Date();
    future.setDate(future.getDate() + 5);
    const date = localDateKey(future);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    HTMLElement.prototype.scrollIntoView = vi.fn();
    render(<BookingSection availableDates={[date]} slug="ada-ink" />);
    fireEvent.click(await screen.findByRole("button", { name: `Request ${date}` }));
    expect(screen.getByLabelText("Preferred Date")).toHaveValue(date);
    fireEvent.change(screen.getByLabelText("Full Name *"), { target: { value: "Test Client" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "client@example.test" } });
    fireEvent.change(screen.getByLabelText("Tattoo Idea *"), { target: { value: "Portrait tattoo" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/contact", expect.objectContaining({ method: "POST" })));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      preferredDate: date,
      idea: "Portrait tattoo",
      email: "client@example.test",
      artistSlug: "ada-ink",
    });
    expect(await screen.findByText("Request sent.")).toBeVisible();
  });

  it("shows a pinned portfolio reference and preferred budget without inventing captions", () => {
    render(
      <BookingSection
        availableDates={[]}
        slug="miguel"
        hideAvailability
        pinnedReference={pinned}
        preferredBudget="Full Day · $800–$1,000"
        onClearPinned={vi.fn()}
      />
    );
    expect(screen.getByTestId("pinned-reference")).toHaveTextContent("Portrait Study");
    expect(screen.getByTestId("pinned-reference")).toHaveTextContent("Forearm · Realism");
    expect(screen.getByLabelText("Budget (optional)")).toHaveValue("Full Day · $800–$1,000");
  });

  it("accepts a controlled preferredDate from MultiMonthCalendar selection", () => {
    render(
      <BookingSection
        availableDates={[]}
        slug="miguel"
        hideAvailability
        preferredDate="2026-12-22"
        onPreferredDateChange={vi.fn()}
      />
    );
    expect(screen.getByLabelText("Preferred Date")).toHaveValue("2026-12-22");
  });

  it("includes the pinned portfolio title and image URL in the consultation message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    render(
      <BookingSection
        availableDates={[]}
        slug="miguel"
        hideAvailability
        pinnedReference={pinned}
      />
    );
    fireEvent.change(screen.getByLabelText("Full Name *"), { target: { value: "Test Client" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "client@example.test" } });
    fireEvent.change(screen.getByLabelText("Tattoo Idea *"), { target: { value: "Similar piece" } });
    fireEvent.change(screen.getByLabelText("Additional Notes"), { target: { value: "Please match this" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/contact", expect.objectContaining({ method: "POST" })));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.message).toContain("Portrait Study");
    expect(body.message).toContain("/a.jpg");
    expect(body.message).toContain("Please match this");
    expect(body.artistSlug).toBe("miguel");
  });
});
