"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import type { Consultation } from "@/services/consultation-service";
import type { PricingTier } from "@/lib/mock-artists";
import { draftOffer, type OfferDraft } from "@/lib/offer-draft";
import { formatNextOpenDate } from "@/lib/piece-caption";
import { requestStage } from "@/lib/request-stage";
import { localDateKey } from "../[slug]/UpcomingDates";

const payKey = (slug: string) => `inkbook-payment-link-${slug}`;

export function OfferComposer({
  slug,
  c,
  all,
  pricing,
  openDates,
  onSend,
  onCancel,
}: {
  slug: string;
  c: Consultation;
  all: Consultation[];
  pricing: PricingTier[];
  openDates: string[];
  /** Resolves to an error message, or null when sent. */
  onSend: (offer: Omit<OfferDraft, "hours"> & { hours: number }) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const id = useId();
  const today = localDateKey(new Date());
  const [draft, setDraft] = useState(() => draftOffer(c, pricing, openDates, today));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The deposit link rarely changes between clients, so remember the last one.
    try {
      const saved = localStorage.getItem(payKey(slug));
      if (saved) setDraft((d) => (d.paymentUrl ? d : { ...d, paymentUrl: saved }));
    } catch {
      // Private browsing: just start empty.
    }
  }, [slug]);

  const set = (field: keyof OfferDraft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [field]: e.target.value }));

  const upcoming = openDates.filter((d) => d >= today).sort();
  const dates = [
    ...new Set([...(c.preferredDate && c.preferredDate >= today ? [c.preferredDate] : []), ...upcoming]),
  ].slice(0, 6);
  const clash = all.find((other) => {
    if (other.id === c.id || !draft.date || other.offer?.date !== draft.date) return false;
    return ["offered", "deposit", "deposit-sent", "booked"].includes(requestStage(other));
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    const problem = await onSend({ ...draft, hours: Number(draft.hours) });
    setSending(false);
    if (problem) return setError(problem);
    try {
      if (draft.paymentUrl) localStorage.setItem(payKey(slug), draft.paymentUrl);
    } catch {
      // Not being able to remember it is fine.
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 rounded-md border-2 border-stencil bg-sheet p-5 sm:p-6" aria-label="Offer">
      <h3 className="text-xl font-semibold">{c.offer ? "New offer" : "Send an offer"}</h3>

      <fieldset className="mt-4">
        <legend className="field-label">Date</legend>
        {dates.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={draft.date === d}
                onClick={() => setDraft((prev) => ({ ...prev, date: d }))}
                className={`min-h-11 rounded-md border px-3 text-sm font-semibold ${
                  draft.date === d ? "border-stencil bg-stencil text-white" : "border-ink/25 bg-sheet hover:border-stencil"
                }`}
              >
                {formatNextOpenDate(d)}
                {d === c.preferredDate ? ", asked for" : ""}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="col-span-2 text-sm text-graphite sm:col-span-1">
            Any date
            <input type="date" required min={today} value={draft.date} onChange={set("date")} className="mt-1" />
          </label>
          <label className="text-sm text-graphite">
            Start
            <input type="time" required value={draft.time} onChange={set("time")} className="mt-1" />
          </label>
          <label className="text-sm text-graphite">
            Hours
            <input
              type="number"
              required
              min={0.5}
              max={14}
              step={0.5}
              inputMode="decimal"
              value={draft.hours}
              onChange={set("hours")}
              className="mt-1"
            />
          </label>
        </div>
        {clash && (
          <p role="status" className="mt-2 text-sm font-semibold text-alarm">
            {clash.customerName} already has {requestStage(clash) === "booked" ? "a booking" : "an offer"} that day.
          </p>
        )}
      </fieldset>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-price`} className="field-label">
            Price
          </label>
          <input id={`${id}-price`} required maxLength={60} value={draft.price} onChange={set("price")} placeholder="$900" />
        </div>
        <div>
          <label htmlFor={`${id}-deposit`} className="field-label">
            Deposit
          </label>
          <input id={`${id}-deposit`} maxLength={40} value={draft.deposit} onChange={set("deposit")} placeholder="None" />
        </div>
      </div>

      {draft.deposit.trim() && (
        <div className="mt-4">
          <label htmlFor={`${id}-pay`} className="field-label">
            Where they pay it
          </label>
          <input
            id={`${id}-pay`}
            type="url"
            value={draft.paymentUrl}
            onChange={set("paymentUrl")}
            placeholder="https://buy.stripe.com/… or cash.app/…"
          />
          <p className="mt-1.5 text-sm text-graphite">Your own payment link. They only see it after accepting.</p>
        </div>
      )}

      <div className="mt-4">
        <label htmlFor={`${id}-note`} className="field-label">
          Note
        </label>
        <textarea
          id={`${id}-note`}
          rows={3}
          maxLength={1200}
          value={draft.note}
          onChange={set("note")}
          placeholder="What you'd do with the piece, what the price covers"
        />
      </div>

      {error && (
        <p role="alert" className="mt-3 text-[15px] text-alarm">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="submit" disabled={sending} className="btn btn-primary flex-1 sm:flex-none sm:px-8">
          {sending ? "Sending…" : "Send offer"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-line">
            Keep the current one
          </button>
        )}
      </div>
    </form>
  );
}
