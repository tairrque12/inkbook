import type { PortfolioItem, PricingTier } from "@/lib/mock-artists";

const GENERIC_PLACEMENTS = new Set(["custom", "various", "n/a", "na", "other"]);
const GENERIC_TITLE_PATTERNS = [
  /^tattoo( project| piece)?$/i,
  /^portfolio( piece)?$/i,
  /^untitled$/i,
];

/** Honest title: real non-empty title, else style, else null (caller omits). Never invents. */
export function pieceDisplayTitle(item: Pick<PortfolioItem, "title" | "style">): string | null {
  const title = item.title?.trim();
  if (title && !GENERIC_TITLE_PATTERNS.some((re) => re.test(title))) {
    return title;
  }
  const style = item.style?.trim();
  if (style) return style;
  return null;
}

/** Real placement only — omit empty/generic values like "Custom". */
export function pieceDisplayPlacement(placement?: string | null): string | null {
  const value = placement?.trim();
  if (!value) return null;
  if (GENERIC_PLACEMENTS.has(value.toLowerCase())) return null;
  return value;
}

/** Subtitle line: placement · style, omitting missing parts. No fabricated copy. */
export function pieceSubtitle(item: Pick<PortfolioItem, "placement" | "style">): string | null {
  const parts = [pieceDisplayPlacement(item.placement), item.style?.trim() || null].filter(
    Boolean
  ) as string[];
  return parts.length ? parts.join(" · ") : null;
}

/** Match duration/cost to an artist pricing tier when possible; otherwise null. */
export function matchPieceTier(
  item: Pick<PortfolioItem, "cost" | "durationHours">,
  tiers: PricingTier[] | undefined
): PricingTier | null {
  if (!tiers?.length) return null;
  if (item.durationHours !== undefined) {
    const hours = item.durationHours;
    if (hours >= 12) {
      const sleeve = tiers.find((t) => /sleeve/i.test(t.label));
      if (sleeve) return sleeve;
    }
    if (hours >= 6) {
      const full = tiers.find((t) => /full\s*day/i.test(t.label));
      if (full) return full;
    }
    if (hours >= 3) {
      const half = tiers.find((t) => /half\s*day/i.test(t.label));
      if (half) return half;
    }
    const small = tiers.find((t) => /small/i.test(t.label));
    if (small) return small;
  }
  if (item.cost !== undefined) {
    const numeric = tiers
      .map((t) => {
        const nums = t.price.replace(/,/g, "").match(/\d+/g)?.map(Number) ?? [];
        const mid = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : NaN;
        return { tier: t, mid };
      })
      .filter((x) => !Number.isNaN(x.mid))
      .sort((a, b) => Math.abs(a.mid - item.cost!) - Math.abs(b.mid - item.cost!));
    if (numeric[0]) return numeric[0].tier;
  }
  return null;
}

export function typicalSessionLabel(tier: PricingTier | null): string | null {
  if (!tier) return null;
  return `${tier.label} · ${tier.price}`;
}

export function depositLabel(tier: PricingTier | null): string | null {
  if (!tier?.deposit) return null;
  const deposit = tier.deposit.trim();
  if (!deposit) return null;
  if (/after approval/i.test(deposit)) return deposit;
  if (deposit.startsWith("$")) return `${deposit} after approval`;
  return deposit;
}

/** Format next-open date for the floating bar, e.g. "Tue, Dec 22". */
export function formatNextOpenDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** Books Open pill copy from upcoming ISO dates. */
export function booksOpenPill(dates: string[]): string | null {
  if (!dates.length) return null;
  const n = dates.length;
  const first = new Date(`${dates[0]}T12:00:00`);
  const last = new Date(`${dates[dates.length - 1]}T12:00:00`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) {
    return `Books Open · ${n} ${n === 1 ? "date" : "dates"}`;
  }
  const firstMonth = first.toLocaleDateString("en-US", { month: "short" });
  const lastMonth = last.toLocaleDateString("en-US", { month: "short" });
  const range = firstMonth === lastMonth ? firstMonth : `${firstMonth}–${lastMonth}`;
  return `Books Open · ${n} ${n === 1 ? "date" : "dates"} ${range}`;
}
