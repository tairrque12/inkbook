import { safeHttpsUrl } from "@/lib/escape-html";

/** What the artist proposes. The client accepts it as a whole. */
export interface Offer {
  price: string;
  /** Empty string means no deposit is needed. */
  deposit: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM, the artist's local time
  hours: number;
  note: string;
  /** The artist's own payment page (Stripe, Square, Cash App…). */
  paymentUrl: string;
  sentAt: string;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseOffer(value: unknown, now = new Date()): Offer | { error: string } {
  if (!value || typeof value !== "object") return { error: "An offer is required" };
  const raw = value as Record<string, unknown>;
  const price = text(raw.price, 60);
  const deposit = text(raw.deposit, 40);
  const date = text(raw.date, 10);
  const time = text(raw.time, 5) || "10:00";
  const hours = Number(raw.hours ?? 3);
  const paymentInput = text(raw.paymentUrl, 500);
  const paymentUrl = paymentInput ? safeHttpsUrl(paymentInput) : "";

  if (!price) return { error: "Add a price" };
  if (!isRealDate(date)) return { error: "Pick a date" };
  // One day of slack: the server's clock can be ahead of the artist's.
  if (date < new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)) {
    return { error: "That date has already passed" };
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Start time must look like 10:00" };
  if (!Number.isFinite(hours) || hours < 0.5 || hours > 14) {
    return { error: "Session length must be between half an hour and 14 hours" };
  }
  if (paymentUrl === null) return { error: "The deposit link must start with https://" };

  return {
    price,
    deposit,
    date,
    time,
    hours,
    note: text(raw.note, 1200),
    paymentUrl,
    sentAt: now.toISOString(),
  };
}

export function formatOfferDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatOfferTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${suffix}`;
}

function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/**
 * Calendar file with floating local times: the appointment happens on the
 * artist's clock and we don't store a time zone.
 */
export function buildIcs(input: {
  uid: string;
  artistName: string;
  location: string;
  offer: Pick<Offer, "date" | "time" | "hours">;
}): string {
  const { date, time, hours } = input.offer;
  const start = new Date(`${date}T${time}:00Z`);
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
  const stamp = (d: Date) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//inkbook//request//EN",
    "BEGIN:VEVENT",
    `UID:${input.uid}@ink-book.com`,
    `DTSTAMP:${stamp(new Date())}Z`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(`Tattoo with ${input.artistName}`)}`,
    ...(input.location ? [`LOCATION:${icsText(input.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
