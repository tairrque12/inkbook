// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RequestInbox } from "./RequestInbox";

const base = {
  id: "c1", artistSlug: "miguel", customerName: "Jo Park", customerEmail: "jo@example.test", customerPhone: "(512) 555-0100",
  tattooIdea: "Koi half sleeve", placement: "Forearm", budget: "Full Day · $800", preferredDate: "2099-01-12",
  message: "Afternoons\n\n[Pinned portfolio reference: Samurai mask — /portfolio/MiguelTat6.JPEG]",
  referenceImageUrls: [], status: "pending", createdAt: "2026-12-20T00:00:00Z",
  brief: { zone: "left-forearm", view: "front", sizeInches: 9 }, offer: null, clientDecision: null, depositState: null,
};
const offer = { price: "$900", deposit: "$100", date: "2099-01-12", time: "10:00", hours: 6, note: "", paymentUrl: "", sentAt: "x" };
const pricing = [{ label: "Full Day", price: "$800–$1,000", deposit: "$100", hours: "6+ hours", description: "" }];

let items: object[];
let patches: { url: string; body: Record<string, unknown> }[];
let patchReply: { status: number; body: object };

beforeEach(() => {
  patches = [];
  patchReply = { status: 200, body: { ok: true, emailed: true } };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
    if (init?.method === "PATCH") {
      patches.push({ url, body: JSON.parse(String(init.body)) });
      return json(patchReply.body, patchReply.status);
    }
    if (url.endsWith("/messages")) return json({ messages: [], roomUrl: "https://x.test/request/t" });
    return json({ consultations: items });
  }));
});
afterEach(() => vi.unstubAllGlobals());

const open = async (onDateClosed?: (d: string) => void) => {
  render(<RequestInbox slug="miguel" pricing={pricing} openDates={["2099-01-20"]} onDateClosed={onDateClosed} />);
  fireEvent.click(await screen.findByRole("button", { name: /Jo Park/ }));
};

describe("RequestInbox", () => {
  it("shows the brief and sends an offer prefilled from it", async () => {
    items = [base];
    await open();
    expect(screen.getByText("Afternoons")).toBeInTheDocument();
    expect(screen.getByText("Samurai mask")).toBeInTheDocument();
    expect(screen.queryByText(/Pinned portfolio/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Text" })).toHaveAttribute("href", "sms:+15125550100");
    fireEvent.click(screen.getByRole("button", { name: "Send offer" }));
    expect(await screen.findByText(/Offer sent\. Jo Park has been emailed/)).toBeInTheDocument();
    expect(patches[0]).toMatchObject({
      url: "/api/admin/miguel/consultations/c1",
      body: { offer: { price: "$800–$1,000", deposit: "$100", date: "2099-01-12", hours: 6 } },
    });
  });

  it("says so when the list cannot refresh after a save", async () => {
    items = [base];
    await open();
    const online = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === "PATCH" || url.endsWith("/messages") ? online(url, init) : new Response("", { status: 500 })
    ));
    fireEvent.click(screen.getByRole("button", { name: "Send offer" }));
    expect(await screen.findByText(/may be out of date/)).toBeInTheDocument();
    vi.stubGlobal("fetch", online);
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.queryByText(/may be out of date/)).not.toBeInTheDocument());
  });

  it("warns when someone else is already booked that day", async () => {
    items = [base, { ...base, id: "c2", customerName: "Sam Lee", status: "confirmed", offer }];
    await open();
    expect(screen.getByText(/Sam Lee already has a booking that day/)).toBeInTheDocument();
  });

  it("confirms a deposit, closes the date, and admits when no email went out", async () => {
    items = [{ ...base, status: "approved", offer, clientDecision: "accepted", depositState: "sent" }];
    patchReply.body = { ok: true, emailed: false };
    const closed = vi.fn();
    await open(closed);
    fireEvent.click(screen.getByRole("button", { name: /Deposit arrived/ }));
    expect(await screen.findByText(/email didn't go out/)).toBeInTheDocument();
    expect(patches[0].body).toEqual({ action: "confirm-deposit" });
    expect(closed).toHaveBeenCalledWith("2099-01-12");
  });

  it("asks before declining and shows the server's reason when a change fails", async () => {
    items = [base];
    patchReply = { status: 503, body: { error: "Run the migration" } };
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(patches).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: /Yes, turn Jo down/ }));
    expect(await screen.findByText("Run the migration")).toBeInTheDocument();
  });

  it("sorts requests by who has to act", async () => {
    items = [base, { ...base, id: "c2", customerName: "Waiting W", status: "approved", offer }];
    render(<RequestInbox slug="miguel" pricing={[]} openDates={[]} />);
    await screen.findByRole("button", { name: /Jo Park/ });
    expect(screen.queryByRole("button", { name: /Waiting W/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Waiting on client/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Waiting W/ })).toBeInTheDocument());
  });
});
