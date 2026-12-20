import { describe, expect, it } from "vitest";
import {
  booksOpenPill,
  depositLabel,
  formatNextOpenDate,
  matchPieceTier,
  pieceDisplayPlacement,
  pieceDisplayTitle,
  pieceSubtitle,
  typicalSessionLabel,
} from "./piece-caption";
import type { PricingTier } from "./mock-artists";

const tiers: PricingTier[] = [
  {
    label: "Small",
    price: "$100",
    deposit: "$50",
    hours: "1–2 hours",
    description: "Simple symbols",
  },
  {
    label: "Half Day",
    price: "$400–$600",
    deposit: "$100",
    hours: "3–5 hours",
    description: "Detailed forearm",
  },
  {
    label: "Full Day",
    price: "$800–$1,000",
    deposit: "$100 after approval",
    hours: "6+ hours",
    description: "Large pieces",
  },
  {
    label: "Full Sleeve",
    price: "$800–$1,000",
    deposit: "$100",
    hours: "4–5 sessions",
    description: "Multi-session",
  },
];

describe("piece captions — never invent", () => {
  it("uses real titles and omits generic/missing ones gracefully", () => {
    expect(pieceDisplayTitle({ title: "Cross with Red Drape", style: "Realism" })).toBe(
      "Cross with Red Drape"
    );
    expect(pieceDisplayTitle({ title: "Tattoo project", style: "Realism" })).toBe("Realism");
    expect(pieceDisplayTitle({ title: "Tattoo", style: "Realism" })).toBe("Realism");
    expect(pieceDisplayTitle({ title: "Portfolio piece", style: undefined })).toBeNull();
    expect(pieceDisplayTitle({ title: "Untitled", style: "  " })).toBeNull();
    expect(pieceDisplayTitle({ title: "  ", style: undefined })).toBeNull();
    expect(pieceDisplayTitle({ title: undefined, style: "Fine Detail" })).toBe("Fine Detail");
  });

  it("omits generic placements like Custom", () => {
    expect(pieceDisplayPlacement("Forearm")).toBe("Forearm");
    expect(pieceDisplayPlacement("Custom")).toBeNull();
    expect(pieceDisplayPlacement("various")).toBeNull();
    expect(pieceDisplayPlacement("N/A")).toBeNull();
    expect(pieceDisplayPlacement(" other ")).toBeNull();
    expect(pieceDisplayPlacement("")).toBeNull();
    expect(pieceDisplayPlacement(null)).toBeNull();
    expect(pieceDisplayPlacement(undefined)).toBeNull();
  });

  it("builds honest subtitles from real fields only", () => {
    expect(pieceSubtitle({ placement: "Forearm", style: "Realism" })).toBe("Forearm · Realism");
    expect(pieceSubtitle({ placement: "Custom", style: "Realism" })).toBe("Realism");
    expect(pieceSubtitle({ placement: "Chest", style: "  " })).toBe("Chest");
    expect(pieceSubtitle({ placement: "Custom", style: undefined })).toBeNull();
  });

  it("matches session tiers from duration and cost without fabricating prices", () => {
    expect(matchPieceTier({ durationHours: 16 }, tiers)?.label).toBe("Full Sleeve");
    expect(matchPieceTier({ durationHours: 7 }, tiers)?.label).toBe("Full Day");
    expect(matchPieceTier({ durationHours: 4 }, tiers)?.label).toBe("Half Day");
    expect(matchPieceTier({ durationHours: 1 }, tiers)?.label).toBe("Small");
    expect(
      matchPieceTier({ durationHours: 20 }, [
        { label: "Custom Quote", price: "TBD", deposit: "", hours: "", description: "" },
      ])
    ).toBeNull();
    expect(matchPieceTier({ cost: 550 }, tiers)?.label).toBe("Half Day");
    expect(matchPieceTier({ cost: 50 }, [{ label: "X", price: "ask", deposit: "", hours: "", description: "" }])).toBeNull();
    expect(matchPieceTier({}, tiers)).toBeNull();
    expect(matchPieceTier({ durationHours: 7 }, undefined)).toBeNull();
    expect(matchPieceTier({ durationHours: 7 }, [])).toBeNull();
    expect(typicalSessionLabel(null)).toBeNull();
    expect(typicalSessionLabel(tiers[2])).toBe("Full Day · $800–$1,000");
    expect(depositLabel(null)).toBeNull();
    expect(depositLabel({ ...tiers[0], deposit: "" })).toBeNull();
    expect(depositLabel({ ...tiers[0], deposit: "   " })).toBeNull();
    expect(depositLabel(tiers[2])).toBe("$100 after approval");
    expect(depositLabel(tiers[0])).toBe("$50 after approval");
    expect(depositLabel({ ...tiers[0], deposit: "waived" })).toBe("waived");
  });

  it("formats books-open pill and next-open date from real dates", () => {
    expect(booksOpenPill([])).toBeNull();
    expect(booksOpenPill(["2026-12-22"])).toBe("Books Open · 1 date Dec");
    expect(booksOpenPill(["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"])).toBe(
      "Books Open · 4 dates Dec–Jan"
    );
    expect(booksOpenPill(["not-a-date"])).toBe("Books Open · 1 date");
    expect(formatNextOpenDate("2026-12-22")).toBe("Tue, Dec 22");
    expect(formatNextOpenDate("bogus")).toBe("bogus");
  });
});
