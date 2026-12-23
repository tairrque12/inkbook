import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PricingTier } from "@/lib/mock-artists";
import { siteOrigin } from "./base-url";
import { briefFacts, isValidZone, parseBrief, recommendTier, sizeComparison, zoneLabel, zonePlacement } from "./brief";
import { buildIcs, formatOfferDate, formatOfferTime, parseOffer, type Offer } from "./offer";
import { draftOffer, quickReplies } from "./offer-draft";
import { readRequestNotes } from "./request-notes";
import { needsArtist, requestStage } from "./request-stage";
import { createRequestToken, readRequestToken, requestPath } from "./request-token";

const tier = (label: string, hours: string): PricingTier => ({ label, hours, price: `${label} price`, deposit: "$100", description: "" });
const tiers = [tier("Small", "1–2 hours"), tier("Half Day", "3–5 hours"), tier("Full Day", "6+ hours"), tier("Full Sleeve", "4–5 full day sessions")];
const now = new Date("2026-12-20T12:00:00Z");
const good = { price: "$900", deposit: "$100", date: "2027-01-12", time: "10:00", hours: 6, note: " Hi ", paymentUrl: "https://pay.example.test/x" };

afterEach(() => vi.unstubAllEnvs());

describe("brief", () => {
  it("keeps only known, well-formed fields", () => {
    expect(parseBrief({ zone: "left-forearm", view: "back", sizeInches: 99, palette: "color", coverUp: true, firstTattoo: false, evil: 1 })).toEqual({
      zone: "left-forearm", view: "back", sizeInches: 20, palette: "color", coverUp: true, firstTattoo: false,
    });
    for (const bad of [null, "x", [], {}, { zone: "forearm" }, { zone: "left-neck" }, { palette: "toString" }, { sizeInches: NaN }]) {
      expect(parseBrief(bad)).toBeNull();
    }
    expect(parseBrief({ zone: "neck", view: "side" })).toEqual({ zone: "neck" });
    expect(isValidZone("constructor")).toBe(false);
  });

  it("describes placement, size and extras", () => {
    expect(zoneLabel("left-forearm", "back")).toBe("Left forearm, back");
    expect(zoneLabel("left-upper-back", "back")).toBe("Left upper back");
    expect(zoneLabel("mystery")).toBe("Mystery");
    expect(zonePlacement("right-thigh")).toBe("Leg");
    expect(zonePlacement("mystery")).toBe("Other");
    expect(briefFacts(null)).toEqual([]);
    expect(briefFacts({ zone: "neck", sizeInches: 3, palette: "unsure", coverUp: true, firstTattoo: true })).toEqual([
      "Neck", "3 in", "Not sure on color", "Cover-up", "First tattoo",
    ]);
    expect(new Set([1, 2, 4, 6, 8, 11, 14, 20].map(sizeComparison)).size).toBe(8);
  });

  it("recommends only tiers the artist published", () => {
    expect(recommendTier(2, tiers)?.label).toBe("Small");
    expect(recommendTier(6, tiers)?.label).toBe("Half Day");
    expect(recommendTier(12, tiers)?.label).toBe("Full Day");
    expect(recommendTier(2, tiers, "Full Sleeve")?.label).toBe("Full Sleeve");
    expect(recommendTier(2, [tiers[2]], "Full Sleeve")?.label).toBe("Full Day");
    expect(recommendTier(2, [])).toBeNull();
  });
});

describe("offer", () => {
  it("accepts a complete offer", () => {
    expect(parseOffer(good, now)).toEqual({ ...good, note: "Hi", sentAt: now.toISOString() });
    expect(parseOffer({ price: "$1", date: "2026-12-19" }, now)).toMatchObject({ time: "10:00", hours: 3, deposit: "", paymentUrl: "" });
  });

  it.each([
    [null, /required/], [{ ...good, price: "" }, /price/], [{ ...good, date: "2027-02-30" }, /Pick a date/],
    [{ ...good, date: "soon" }, /Pick a date/], [{ ...good, date: "2026-12-01" }, /passed/], [{ ...good, time: "25:00" }, /Start time/],
    [{ ...good, hours: 40 }, /length/], [{ ...good, hours: "x" }, /length/], [{ ...good, paymentUrl: "javascript:alert(1)" }, /https/],
  ])("rejects %j", (input, message) => {
    expect((parseOffer(input, now) as { error: string }).error).toMatch(message);
  });

  it("formats dates and writes a calendar file on the artist's clock", () => {
    expect(formatOfferDate("2027-01-12")).toBe("Tuesday, January 12");
    expect([formatOfferTime("00:30"), formatOfferTime("10:00"), formatOfferTime("13:05")]).toEqual(["12:30am", "10am", "1:05pm"]);
    const ics = buildIcs({ uid: "u", artistName: "A; B", location: "Austin, TX", offer: { date: "2027-01-12", time: "20:00", hours: 6 } });
    expect(ics).toContain("DTSTART:20270112T200000\r\nDTEND:20270113T020000\r\n");
    expect(ics).toContain("SUMMARY:Tattoo with A\\; B");
    expect(ics).toContain("LOCATION:Austin\\, TX");
    expect(buildIcs({ uid: "u", artistName: "A", location: "", offer: { date: "2027-01-12", time: "10:00", hours: 1 } })).not.toContain("LOCATION");
  });
});

describe("offer draft", () => {
  const ask = { budget: "Half Day · $400", preferredDate: "2027-01-05", offer: null };
  it("starts from what the client asked for", () => {
    expect(draftOffer(ask, tiers, ["2026-12-28"], "2026-12-20", "https://p")).toEqual({
      price: "Half Day price", deposit: "$100", date: "2027-01-05", time: "10:00", hours: "3", note: "", paymentUrl: "https://p",
    });
    expect(draftOffer({ ...ask, budget: "Full Sleeve", preferredDate: "2026-01-01" }, tiers, ["2027-02-02", "2026-12-28", "2026-12-01"], "2026-12-20")).toMatchObject({ date: "2026-12-28", hours: "7" });
    expect(draftOffer({ budget: null, preferredDate: null, offer: null }, [], [], "2026-12-20")).toMatchObject({ price: "", date: "", hours: "3" });
    expect(draftOffer({ ...ask, budget: "Odd · $5" }, [tier("Odd", "a while")], [], "2026-12-20").hours).toBe("3");
  });

  it("reuses an earlier offer but not a date that has gone by", () => {
    const offer: Offer = { ...good, sentAt: "x" };
    expect(draftOffer({ ...ask, offer }, tiers, [], "2026-12-20")).toMatchObject({ date: "2027-01-12", hours: "6" });
    expect(draftOffer({ ...ask, offer }, tiers, [], "2027-03-01").date).toBe("");
  });

  it("asks only for what's missing", () => {
    expect(quickReplies({ brief: null, referenceImageUrls: [] })).toHaveLength(2);
    expect(quickReplies({ brief: { sizeInches: 4 }, referenceImageUrls: ["x"] })).toEqual([]);
    expect(quickReplies({ brief: { sizeInches: 4, coverUp: true, firstTattoo: true }, referenceImageUrls: ["x"] })).toHaveLength(2);
  });
});

describe("request notes", () => {
  it("separates the client's words from machine notes", () => {
    expect(readRequestNotes("Afternoons only [please]\n\n[Flexible dates: yes — x]\n\n[Brief: Neck · 3 in]\n\n[Pinned portfolio reference: Koi — /portfolio/a.JPEG]")).toEqual({
      text: "Afternoons only [please]", pinned: { title: "Koi", imageUrl: "/portfolio/a.JPEG" },
    });
    expect(readRequestNotes("[Pinned portfolio reference: Koi]").pinned).toEqual({ title: "Koi", imageUrl: "" });
    expect(readRequestNotes(null)).toEqual({ text: "", pinned: null });
  });
});

describe("request stage", () => {
  const base = { status: "approved" as const, offer: { ...good, sentAt: "x" } as Offer, clientDecision: null, depositState: null };
  it.each([
    [{ status: "pending" as const }, "new", true], [{ offer: null }, "approved", true], [{}, "offered", false],
    [{ clientDecision: "accepted" as const, depositState: "due" as const }, "deposit", false],
    [{ clientDecision: "accepted" as const, depositState: "sent" as const }, "deposit-sent", true],
    [{ clientDecision: "declined" as const }, "passed", true], [{ status: "confirmed" as const }, "booked", false], [{ status: "declined" as const }, "declined", false],
  ])("%j is %s", (patch, stage, needs) => {
    expect(requestStage({ ...base, ...patch })).toBe(stage);
    expect(needsArtist(requestStage({ ...base, ...patch }))).toBe(needs);
  });
});

describe("request token", () => {
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
  beforeEach(() => vi.stubEnv("ADMIN_TOKEN_SECRET", "unit-test-secret"));
  it("round-trips and rejects anything altered", () => {
    const token = createRequestToken(id);
    expect(readRequestToken(token)).toBe(id);
    expect(requestPath(id)).toBe(`/request/${token}`);
    const other = createRequestToken("3f2504e0-4f89-41d3-9a0c-0305e82c3302");
    for (const bad of ["", id, `${id}.`, `${id}.short`, `${token}.x`, `nope.${token.split(".")[1]}`, `${id}.${other.split(".")[1]}`]) {
      expect(readRequestToken(bad)).toBeNull();
    }
    vi.stubEnv("ADMIN_TOKEN_SECRET", "rotated");
    expect(readRequestToken(token)).toBeNull();
  });
  it("opens nothing when no secret is configured", () => {
    const token = createRequestToken(id);
    vi.stubEnv("ADMIN_TOKEN_SECRET", undefined);
    vi.stubEnv("ADMIN_PASSWORD", undefined);
    vi.stubEnv("NODE_ENV", "production");
    expect(readRequestToken(token)).toBeNull();
  });
});

describe("site origin", () => {
  it("uses the configured origin, else the canonical one", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://x.test//");
    expect(siteOrigin()).toBe("https://x.test");
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "");
    expect(siteOrigin()).toBe("https://www.ink-book.com");
  });
});
