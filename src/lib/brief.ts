import type { PricingTier } from "@/lib/mock-artists";

/** The structured part of a request: everything an artist would otherwise ask for in DMs. */
export interface TattooBrief {
  /** Body-map zone id, e.g. "left-forearm". */
  zone?: string;
  view?: "front" | "back";
  /** Longest side, in inches. */
  sizeInches?: number;
  palette?: "black-grey" | "color" | "unsure";
  coverUp?: boolean;
  firstTattoo?: boolean;
}

export const MIN_SIZE_IN = 1;
export const MAX_SIZE_IN = 20;

/** Zone (without side) → readable name and the placement chip it belongs to. */
export const ZONES: Record<string, { name: string; placement: string; paired: boolean }> = {
  neck: { name: "neck", placement: "Other", paired: false },
  chest: { name: "chest", placement: "Chest", paired: true },
  stomach: { name: "stomach", placement: "Other", paired: false },
  ribs: { name: "ribs", placement: "Other", paired: true },
  shoulder: { name: "shoulder", placement: "Upper Arm", paired: true },
  "upper-arm": { name: "upper arm", placement: "Upper Arm", paired: true },
  forearm: { name: "forearm", placement: "Forearm", paired: true },
  hand: { name: "hand", placement: "Other", paired: true },
  "upper-back": { name: "upper back", placement: "Back", paired: true },
  "lower-back": { name: "lower back", placement: "Back", paired: false },
  hip: { name: "hip", placement: "Other", paired: true },
  thigh: { name: "thigh", placement: "Leg", paired: true },
  "lower-leg": { name: "lower leg", placement: "Leg", paired: true },
  foot: { name: "foot", placement: "Other", paired: true },
};

function splitZone(id: string): { side: "left" | "right" | null; key: string } {
  const match = /^(left|right)-(.+)$/.exec(id);
  return match
    ? { side: match[1] as "left" | "right", key: match[2] }
    : { side: null, key: id };
}

export function isValidZone(id: unknown): id is string {
  if (typeof id !== "string") return false;
  const { side, key } = splitZone(id);
  return Object.hasOwn(ZONES, key) && ZONES[key].paired === (side !== null);
}

/** "left-forearm" + "back" → "Left forearm, back". */
export function zoneLabel(id: string, view?: "front" | "back"): string {
  const { side, key } = splitZone(id);
  const name = [side, ZONES[key]?.name ?? key].filter(Boolean).join(" ");
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  // "Upper back, back" says nothing extra.
  return view && !/back|chest|stomach/.test(key) ? `${label}, ${view}` : label;
}

export function zonePlacement(id: string): string {
  return ZONES[splitZone(id).key]?.placement ?? "Other";
}

export const PALETTE_LABELS = {
  "black-grey": "Black & grey",
  color: "Color",
  unsure: "Not sure on color",
} as const;

/** Keep only known, well-formed fields. Returns null when nothing useful remains. */
export function parseBrief(value: unknown): TattooBrief | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const brief: TattooBrief = {};
  if (isValidZone(raw.zone)) {
    brief.zone = raw.zone;
    if (raw.view === "front" || raw.view === "back") brief.view = raw.view;
  }
  if (typeof raw.sizeInches === "number" && Number.isFinite(raw.sizeInches)) {
    brief.sizeInches = Math.min(MAX_SIZE_IN, Math.max(MIN_SIZE_IN, Math.round(raw.sizeInches)));
  }
  if (typeof raw.palette === "string" && Object.hasOwn(PALETTE_LABELS, raw.palette)) {
    brief.palette = raw.palette as TattooBrief["palette"];
  }
  if (typeof raw.coverUp === "boolean") brief.coverUp = raw.coverUp;
  if (typeof raw.firstTattoo === "boolean") brief.firstTattoo = raw.firstTattoo;
  return Object.keys(brief).length ? brief : null;
}

/** Short facts for cards and emails, most useful first. */
export function briefFacts(brief: TattooBrief | null | undefined): string[] {
  if (!brief) return [];
  const facts: string[] = [];
  if (brief.zone) facts.push(zoneLabel(brief.zone, brief.view));
  if (brief.sizeInches) facts.push(`${brief.sizeInches} in`);
  if (brief.palette) facts.push(PALETTE_LABELS[brief.palette]);
  if (brief.coverUp) facts.push("Cover-up");
  if (brief.firstTattoo) facts.push("First tattoo");
  return facts;
}

/** Everyday comparison so "7 inches" means something. */
export function sizeComparison(inches: number): string {
  if (inches <= 1) return "about the size of a quarter";
  if (inches <= 2) return "about the size of a matchbox";
  if (inches <= 4) return "about the size of a credit card";
  if (inches <= 6) return "about as long as a phone";
  if (inches <= 8) return "about as long as your open hand";
  if (inches <= 11) return "about as long as a sheet of paper";
  if (inches <= 14) return "a little longer than a ruler";
  return "most of an arm, thigh or back panel";
}

/** Best-guess session for a size. Only ever returns a tier the artist published. */
export function recommendTier(
  sizeInches: number,
  tiers: PricingTier[],
  placement?: string | null
): PricingTier | null {
  const find = (re: RegExp) => tiers.find((t) => re.test(t.label)) ?? null;
  if (placement && /sleeve/i.test(placement)) return find(/sleeve/i) ?? find(/full\s*day/i);
  if (sizeInches <= 3) return find(/small/i);
  if (sizeInches <= 7) return find(/half\s*day/i);
  return find(/full\s*day/i);
}

/** Other words people use for a zone, and which side of the body each means. */
const PLACE_WORDS: Record<string, { front?: string; back?: string }> = {
  neck: { front: "throat", back: "nape" },
  chest: { front: "pec sternum collarbone" },
  stomach: { front: "belly abdomen" },
  ribs: { front: "side" },
  shoulder: { front: "", back: "blade" },
  "upper-arm": { front: "bicep", back: "tricep" },
  forearm: { front: "wrist inner", back: "wrist outer elbow" },
  hand: { front: "palm", back: "fingers knuckles" },
  "upper-back": { back: "spine shoulder blade" },
  "lower-back": { back: "spine" },
  hip: { front: "waist", back: "glute butt" },
  thigh: { front: "quad leg", back: "hamstring leg" },
  "lower-leg": { front: "shin ankle leg", back: "calf ankle leg" },
  foot: { front: "toes ankle", back: "heel ankle" },
};

const PLACES = Object.entries(PLACE_WORDS).flatMap(([key, words]) =>
  (ZONES[key].paired ? ["left", "right"] : [null]).flatMap((side) =>
    (["front", "back"] as const)
      .filter((view) => words[view] !== undefined)
      .map((view) => {
        const zone = side ? `${side}-${key}` : key;
        const label = zoneLabel(zone, view);
        return { zone, view, label, words: `${label} ${words[view]}`.toLowerCase().split(/[\s,]+/) };
      })
  )
);

/** Body-map zones matching what was typed; every typed word has to start one of the zone's words. */
export function searchPlaces(query: string): { zone: string; view: "front" | "back"; label: string }[] {
  const typed = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (typed.length === 0) return [];
  // "upper back" also matches "upper arm, back", so the exact phrase goes first.
  const phrase = typed.join(" ");
  const rank = (label: string) => (label.toLowerCase().includes(phrase) ? 0 : 1);
  return PLACES.filter((place) => typed.every((t) => place.words.some((w) => w.startsWith(t)))).sort(
    (a, b) => rank(a.label) - rank(b.label)
  );
}
