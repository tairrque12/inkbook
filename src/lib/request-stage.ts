import type { Consultation } from "@/services/consultation-service";

/** Where a request stands. One source of truth for the inbox, the room and emails. */
export type RequestStage =
  | "new" // waiting on the artist
  | "approved" // approved without an offer (before offers existed)
  | "offered" // waiting on the client's answer
  | "deposit" // accepted, deposit due
  | "deposit-sent" // client says it's paid, artist to confirm
  | "booked"
  | "passed" // client turned the offer down
  | "declined";

export function requestStage(
  c: Pick<Consultation, "status" | "offer" | "clientDecision" | "depositState">
): RequestStage {
  if (c.status === "confirmed") return "booked";
  if (c.status === "declined") return "declined";
  if (c.status === "pending") return "new";
  if (!c.offer) return "approved";
  if (c.clientDecision === "declined") return "passed";
  if (c.clientDecision !== "accepted") return "offered";
  return c.depositState === "sent" ? "deposit-sent" : "deposit";
}

/** Stages where the artist is the one holding things up. */
export function needsArtist(stage: RequestStage): boolean {
  return stage === "new" || stage === "approved" || stage === "deposit-sent" || stage === "passed";
}
