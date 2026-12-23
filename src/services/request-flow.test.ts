import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/tests/fake-db";
import type { Offer } from "@/lib/offer";
import { closeArtistDate, getArtistContact } from "./artist-directory";
import { ConsultationService, MigrationNeededError } from "./consultation-service";
import { loadRequestRoom } from "./request-room";
import { SlotService } from "./slot-service";

const offer: Offer = {
  price: "$900", deposit: "$100", date: "2027-01-12", time: "10:00", hours: 6, note: "",
  paymentUrl: "https://pay.example.test/x", sentAt: "2026-12-20T00:00:00.000Z",
};
const row = {
  id: "c1", artist_slug: "miguel", customer_name: "Jo Park", customer_email: "jo@example.test",
  customer_phone: null, tattoo_idea: "Koi", placement: null, budget: null, preferred_date: null,
  message: null, reference_image_urls: ["https://x.test/a.jpg", "javascript:alert(1)"],
  status: "approved", created_at: "2026-12-19T00:00:00Z", offer,
};
const missing = { error: { message: "no column", code: "PGRST204" } };
const broken = { error: { message: "down" } };

afterEach(() => vi.unstubAllEnvs());

describe("ConsultationService offers and messages", () => {
  it("get() scopes to the artist when asked", async () => {
    const f = fakeDb({ data: row });
    expect((await new ConsultationService(f.db).get("c1", "miguel"))?.offer).toEqual(offer);
    expect(f.has("eq", "artist_slug", "miguel")).toBe(true);
    expect(await new ConsultationService(fakeDb({ data: null }).db).get("c1")).toBeNull();
    await expect(new ConsultationService(fakeDb(broken).db).get("c1")).rejects.toThrow("down");
  });

  it("keeps a request even when the brief column is missing", async () => {
    const f = fakeDb(missing, { data: row });
    const saved = await new ConsultationService(f.db).create({
      artistSlug: "miguel", customerName: "Jo", customerEmail: "jo@example.test", tattooIdea: "Koi",
      brief: { sizeInches: 5 },
    });
    expect(saved.id).toBe("c1");
    const inserts = f.calls.filter((c) => c.op === "insert").map((c) => c.args[0]);
    expect(inserts[0]).toHaveProperty("brief");
    expect(inserts[1]).not.toHaveProperty("brief");
  });

  it("sendOffer clears any earlier answer and stays inside the artist's own requests", async () => {
    const f = fakeDb({});
    await new ConsultationService(f.db).sendOffer("c1", "miguel", offer);
    expect(f.has("update", { status: "approved", offer, client_decision: null, deposit_state: null })).toBe(true);
    expect(f.has("eq", "artist_slug", "miguel")).toBe(true);
    await expect(new ConsultationService(fakeDb(missing).db).sendOffer("c1", "miguel", offer)).rejects.toBeInstanceOf(MigrationNeededError);
  });

  it("decide() only answers the exact offer the client saw", async () => {
    const f = fakeDb({ data: [{ id: "c1" }] });
    const next = { status: "approved" as const, depositState: "due" as const };
    expect(await new ConsultationService(f.db).decide("c1", offer.sentAt, "accepted", next)).toBe(true);
    expect(f.has("eq", "offer->>sentAt", offer.sentAt)).toBe(true);
    expect(f.has("is", "client_decision", null)).toBe(true);
    expect(await new ConsultationService(fakeDb({ data: [] }).db).decide("c1", "old", "accepted", next)).toBe(false);
    expect(await new ConsultationService(fakeDb({}).db).decide("c1", "old", "declined", next)).toBe(false);
  });

  it("moves the deposit from due to sent to received, once each", async () => {
    const sent = fakeDb({ data: [{ id: "c1" }] });
    expect(await new ConsultationService(sent.db).markDepositSent("c1")).toBe(true);
    expect(sent.has("eq", "deposit_state", "due")).toBe(true);
    const got = fakeDb({ data: [{ id: "c1" }] });
    expect(await new ConsultationService(got.db).confirmDeposit("c1", "miguel")).toBe(true);
    expect(got.has("eq", "client_decision", "accepted")).toBe(true);
    expect(await new ConsultationService(fakeDb({}).db).markDepositSent("c1")).toBe(false);
    expect(await new ConsultationService(fakeDb({}).db).confirmDeposit("c1", "miguel")).toBe(false);
  });

  it("reads and writes messages", async () => {
    const m = { id: "m1", author: "client", body: "Hi", created_at: "t" };
    const svc = (r: object) => new ConsultationService(fakeDb(r).db);
    expect(await svc({ data: [m] }).messages("c1")).toEqual([{ id: "m1", author: "client", body: "Hi", createdAt: "t" }]);
    expect(await svc(missing).messages("c1")).toEqual([]);
    expect(await svc({}).messages("c1")).toEqual([]);
    await expect(svc(broken).messages("c1")).rejects.toThrow("down");
    expect((await svc({ data: m }).addMessage("c1", "client", "Hi")).body).toBe("Hi");
    await expect(svc({}).addMessage("c1", "client", "Hi")).rejects.toThrow("No data");
    await expect(svc(missing).addMessage("c1", "client", "Hi")).rejects.toBeInstanceOf(MigrationNeededError);
  });
});

describe("closing a booked day", () => {
  it("closes only that day's open slots", async () => {
    const f = fakeDb({});
    await new SlotService(f.db).closeDate("miguel", "2027-01-12");
    expect(f.has("eq", "status", "AVAILABLE")).toBe(true);
    expect(f.has("gte", "starts_at", "2027-01-12T00:00:00Z")).toBe(true);
    expect(f.has("lt", "starts_at", "2027-01-13T00:00:00.000Z")).toBe(true);
    await expect(new SlotService(fakeDb(broken).db).closeDate("miguel", "2027-01-12")).rejects.toThrow("down");
  });

  it("also drops it from a self-serve artist's open dates", async () => {
    const f = fakeDb({}, { data: { available_dates: ["2027-01-12", "2027-01-20"] } }, { data: [{ slug: "ana" }] });
    await closeArtistDate(f.db, "ana", "2027-01-12");
    expect(f.has("update", { available_dates: ["2027-01-20"] })).toBe(true);
    expect(f.has("eq", "available_dates", '{"2027-01-12","2027-01-20"}')).toBe(true);
    const none = fakeDb({}, { data: null });
    await closeArtistDate(none.db, "miguel", "2027-01-12");
    expect(none.calls.filter((c) => c.op === "update")).toHaveLength(1);
  });
});

describe("closeArtistDate when two bookings land together", () => {
  it("starts again from the latest list instead of overwriting it", async () => {
    const f = fakeDb(
      {},
      { data: { available_dates: ["2027-01-12", "2027-01-20"] } },
      { data: [] }, // someone else saved first
      { data: { available_dates: ["2027-01-12"] } },
      { data: [{ slug: "ana" }] }
    );
    await closeArtistDate(f.db, "ana", "2027-01-12");
    expect(f.calls.filter((c) => c.op === "update").at(-1)?.args[0]).toEqual({ available_dates: [] });
  });

  it("keeps the booking and logs it when the list never settles", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const tries = Array.from({ length: 5 }, () => [{ data: { available_dates: ["2027-01-12"] } }, { data: [] }]).flat();
    await closeArtistDate(fakeDb({}, ...tries).db, "ana", "2027-01-12");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});

describe("loadRequestRoom photos", () => {
  it("shows uploaded and inline photos, and nothing else", async () => {
    const inline = "data:image/png;base64,iVBORw0KGgo=";
    const urls = ["https://x.test/a.jpg", inline, "javascript:alert(1)", "data:text/html;base64,PHA+", "data:image/svg+xml;base64,PHA+"];
    const f = fakeDb({ data: { ...row, reference_image_urls: urls } }, { data: null }, { data: [] });
    expect((await loadRequestRoom(f.db, "c1"))?.references).toEqual(["https://x.test/a.jpg", inline]);
  });
});

describe("getArtistContact", () => {
  it("uses the artist's own row, then built-in details, then the slug", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://site.test/");
    vi.stubEnv("ARTIST_EMAIL", "m@example.test");
    const ana = await getArtistContact(fakeDb({ data: { name: "Ana", email: "a@example.test", location: "LA" } }).db, "ana");
    expect(ana).toEqual({ slug: "ana", name: "Ana", email: "a@example.test", location: "LA", inboxUrl: "https://site.test/dashboard/ana" });
    const miguel = await getArtistContact(fakeDb({}).db, "miguel");
    expect(miguel).toMatchObject({ name: "Miguel", email: "m@example.test", inboxUrl: "https://site.test/admin/miguel" });
    expect(await getArtistContact(fakeDb({}).db, "nobody")).toMatchObject({ name: "nobody", email: null, location: "" });
    vi.stubEnv("ARTIST_EMAIL", undefined);
    expect((await getArtistContact(fakeDb({}).db, "miguel")).email).toBeNull();
  });
});

describe("loadRequestRoom", () => {
  it("hides the payment link until the client accepts, and never leaks the artist's email", async () => {
    const load = (extra: object) =>
      loadRequestRoom(fakeDb({ data: { ...row, ...extra } }, { data: { name: "Miguel", email: "secret@example.test" } }, { data: [] }).db, "c1");
    const offered = await load({});
    expect(offered?.offer?.paymentUrl).toBe("");
    expect(offered?.references).toEqual(["https://x.test/a.jpg"]);
    expect(offered?.customerFirstName).toBe("Jo");
    expect(JSON.stringify(offered)).not.toContain("secret@");
    expect((await load({ client_decision: "accepted", deposit_state: "due" }))?.offer?.paymentUrl).toBe(offer.paymentUrl);
    expect((await load({ offer: null, status: "pending" }))?.offer).toBeNull();
  });

  it("is null for an unknown request", async () => {
    expect(await loadRequestRoom(fakeDb({}).db, "nope")).toBeNull();
  });
});
