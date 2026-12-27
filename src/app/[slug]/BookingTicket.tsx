import type { PortfolioItem } from "@/lib/mock-artists";
import { pieceDisplayTitle } from "@/lib/piece-caption";
import { safeImageSrc } from "@/lib/safe-image-src";
import { cutout } from "@/lib/stencil";

export interface TicketFacts {
  idea: string;
  where: string | null;
  size: string | null;
  session: string | null;
  date: string | null;
  price: string | null;
}

/** The piece they started from: a cut-out when we have one, else the photo. */
export function PieceArt({ piece, className }: { piece: PortfolioItem; className: string }) {
  const cut = cutout(piece.imageUrl);
  const src = cut ?? safeImageSrc(piece.imageUrl);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- transparent cut-out or already-uploaded photo
    <img
      src={src}
      alt={pieceDisplayTitle(piece) ?? "Portfolio piece"}
      className={`${className} ${cut ? "object-contain object-top" : "object-cover"}`}
    />
  );
}

/** Fills itself in as the client answers, then becomes their receipt. */
export function BookingTicket({ artistName, facts }: { artistName: string; facts: TicketFacts }) {
  const rows: [string, string | null][] = [
    ["Where", facts.where],
    ["Size", facts.size],
    ["Session", facts.session],
    ["Date", facts.date],
  ];
  return (
    <div data-testid="booking-ticket" className="ticket bg-ink text-white">
      <div className="px-5 pb-4 pt-5">
        <p className="font-display text-[44px] leading-[0.92] text-sun">{artistName}</p>
        <p className={`ph-mask mt-2 line-clamp-3 break-words text-base leading-snug ${facts.idea ? "" : "text-white/60"}`}>
          {facts.idea || "Your idea goes here"}
        </p>
      </div>
      <dl className="border-t-2 border-dashed border-white/35 px-5 py-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-1.5">
            <dt className="text-sm text-white/70">{label}</dt>
            <dd className={`text-right font-semibold ${value ? "" : "text-white/40"}`}>{value ?? "To pick"}</dd>
          </div>
        ))}
        <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-white/25 pt-3">
          <dt className="text-sm text-white/70">Estimate</dt>
          <dd className="text-right text-xl font-bold text-sun">{facts.price ?? "After review"}</dd>
        </div>
      </dl>
    </div>
  );
}
