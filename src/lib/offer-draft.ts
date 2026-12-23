import type { PricingTier } from "@/lib/mock-artists";
import type { Consultation } from "@/services/consultation-service";

export interface OfferDraft {
  price: string;
  deposit: string;
  date: string;
  time: string;
  hours: string;
  note: string;
  paymentUrl: string;
}

/** "3–5 hours" → 3, "6+ hours" → 6, "4–5 full day sessions" → one full day. */
function sessionHours(hours: string | undefined): string {
  if (!hours) return "3";
  if (/day/i.test(hours)) return "7";
  return /\d+(\.\d+)?/.exec(hours)?.[0] ?? "3";
}

/** Fill the offer from what the client asked for, so sending one is mostly checking it. */
export function draftOffer(
  c: Pick<Consultation, "budget" | "preferredDate" | "offer">,
  pricing: PricingTier[],
  openDates: string[],
  today: string,
  paymentUrl = ""
): OfferDraft {
  if (c.offer) {
    const { price, deposit, date, time, hours, note, paymentUrl: url } = c.offer;
    return { price, deposit, date: date >= today ? date : "", time, hours: String(hours), note, paymentUrl: url };
  }
  const [label, ...rest] = (c.budget ?? "").split(" · ");
  const tier = pricing.find((t) => t.label === label);
  const wanted = c.preferredDate && c.preferredDate >= today ? c.preferredDate : null;
  return {
    price: tier?.price ?? rest.join(" · "),
    deposit: tier?.deposit ?? "",
    date: wanted ?? openDates.filter((d) => d >= today).sort()[0] ?? "",
    time: "10:00",
    hours: sessionHours(tier?.hours),
    note: "",
    paymentUrl,
  };
}

/** Ask only for what the brief is missing. */
export function quickReplies(c: Pick<Consultation, "brief" | "referenceImageUrls">): string[] {
  const asks: string[] = [];
  if (!c.brief?.sizeInches) asks.push("Roughly how many inches, longest side?");
  if (c.brief?.coverUp) asks.push("Can you send a clear, straight-on photo of what we're covering?");
  else if (c.referenceImageUrls.length === 0) asks.push("Got a photo or two of the style you're after?");
  if (c.brief?.firstTattoo) asks.push("First one, nice. Any questions before you commit?");
  return asks;
}
