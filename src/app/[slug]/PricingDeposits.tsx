"use client";

import type { PricingTier } from "@/lib/mock-artists";

export interface PricingDepositsProps {
  artistName: string;
  pricing?: PricingTier[];
  selectedTierLabel?: string | null;
  onSelectTier?: (tier: PricingTier) => void;
}

function tierSummary(tier: PricingTier): string {
  const hours = tier.hours?.trim();
  const desc = tier.description?.trim();
  if (hours && desc) {
    // Keep the card scannable — first clause of description
    let short = desc.split(/[.,—]/)[0]?.trim() || desc;
    if (short.length > 48) short = `${short.slice(0, 46).trim()}…`;
    return `${hours} · ${short}`;
  }
  return hours || desc || "";
}

function formatDeposit(deposit: string | undefined, label: string): string | null {
  if (!deposit?.trim()) return null;
  const d = deposit.trim();
  const withEa = /sleeve/i.test(label) && !/\/ea/i.test(d) ? `${d}/ea` : d;
  if (/deposit/i.test(withEa)) return withEa;
  return `${withEa} deposit`;
}

function formatPrice(price: string, label: string): string {
  let p = price.trim();
  // Visual spec: "$100 min" for Small, "/ea" for sleeve sessions
  if (/small/i.test(label) && /^\$\d+$/.test(p)) {
    return `${p} min`;
  }
  if (/sleeve/i.test(label)) {
    p = p.replace(/–\$/g, "–").replace(/-\$/g, "–");
    if (!/\/ea/i.test(p)) p = `${p}/ea`;
    return p;
  }
  return p;
}

export function PricingDeposits({
  artistName,
  pricing,
  selectedTierLabel,
  onSelectTier,
}: PricingDepositsProps) {
  const tiers = pricing?.filter((t) => t.label?.trim() && t.price?.trim()) ?? [];

  return (
    <section aria-label="Pricing and deposits" data-testid="pricing-deposits" >
      <h2 className="mb-1 text-xl font-semibold text-ink">Pricing &amp; Deposits</h2>
      <p className="mb-3 text-[13px] text-graphite">
        Final quote is confirmed by {artistName} after reviewing your piece.
      </p>

      {tiers.length === 0 ? (
        <p role="status" className="rounded-md border border-line bg-sheet px-4 py-3 text-sm text-graphite">
          Pricing hasn&apos;t been published yet. {artistName} will confirm your quote after
          reviewing your consultation request.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {tiers.map((tier) => {
            const selected = selectedTierLabel === tier.label;
            const deposit = formatDeposit(tier.deposit, tier.label);
            const summary = tierSummary(tier);
            return (
              <button
                key={tier.label}
                type="button"
                onClick={() => onSelectTier?.(tier)}
                aria-pressed={selected}
                className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-3 text-left transition-colors ${
                  selected
                    ? "border-stencil bg-stencil/10"
                    : "border-line bg-sheet"
                }`}
              >
                <div className="min-w-0">
                  <p className="mb-0.5 text-[15px] font-bold text-ink">{tier.label}</p>
                  {summary && <p className="text-xs text-graphite">{summary}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[14.5px] font-bold text-stencil">
                    {formatPrice(tier.price, tier.label)}
                  </p>
                  {deposit && <p className="mt-0.5 text-xs text-graphite">{deposit}</p>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div
        data-testid="deposit-trust-box"
        className="mt-3 flex items-start gap-2.5 rounded-md border border-stencil/35 bg-stencil/10 px-3.5 py-3"
      >
        <span className="mt-0.5 shrink-0 text-stencil" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="9 12 11 14 15 10" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div>
          <p className="mb-0.5 text-[13px] font-bold text-ink">No charge today</p>
          <p className="text-xs leading-relaxed text-graphite">
            {artistName} sends a deposit link only after approving your request. Your
            deposit goes toward your final total.
          </p>
        </div>
      </div>
    </section>
  );
}
