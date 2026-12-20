// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingSection } from "./BookingSection";
import { localDateKey } from "./UpcomingDates";

afterEach(() => vi.unstubAllGlobals());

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
});
