"use client";

import { useState } from "react";

const PRO_FEATURES = [
  "Everything in Free",
  "Direct Stripe deposit collection",
  "Client dashboard",
  "Priority support",
  { label: "AI booking agent", sub: "handles client chats & bookings for you" },
  { label: "Tattoo visualizer", sub: "customers preview your art on their body before the appointment" },
  { label: "Done-for-you marketing", sub: "we run campaigns on your behalf to grow your client base" },
];

export function ProWaitlistCard() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  }

  return (
    <div className="border border-hairline bg-elevated p-8 flex flex-col gap-6 relative hover:border-champagne/40 transition-colors rounded-sm">
      <div className="absolute top-5 right-5">
        <span className="text-[9px] tracking-widest uppercase bg-champagne/10 text-champagne px-3 py-1.5 border border-champagne/30">
          Coming Soon
        </span>
      </div>

      <div>
        <p className="text-[10px] tracking-widest uppercase text-champagne mb-3">Pro</p>
        <div className="flex items-end gap-1.5">
          <p className="text-bone font-display font-normal" style={{ fontSize: "clamp(2.5rem, 6vw, 3.5rem)" }}>
            $19
          </p>
          <p className="text-stone text-sm mb-2">/mo</p>
        </div>
      </div>

      <div className="border-t border-hairline pt-6 flex flex-col gap-3.5">
        {PRO_FEATURES.map((f) => {
          if (typeof f === "string") {
            return (
              <div key={f} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-champagne shrink-0" aria-hidden="true" />
                <span className="text-stone text-sm">{f}</span>
              </div>
            );
          }
          return (
            <div key={f.label} className="flex items-start gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-champagne shrink-0 mt-1.5" aria-hidden="true" />
              <span className="text-sm leading-snug">
                <span className="text-bone font-medium">{f.label}</span>
                <span className="text-stone"> — {f.sub}</span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-auto border-t border-hairline pt-5">
        {submitted ? (
          <div className="flex flex-col gap-2.5">
            <span className="text-champagne text-xl leading-none" aria-hidden="true">✓</span>
            <p className="text-bone text-sm font-light">You&apos;re on the list.</p>
            <p className="text-stone text-xs leading-relaxed">
              We&apos;ll send a link to{" "}
              <span className="text-bone">{email}</span> the moment Pro goes
              live. Your first month is completely free.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <p className="text-stone text-xs leading-relaxed">
              Join the beta — get your first month free when Pro launches.
            </p>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button
              type="submit"
              className="h-11 border border-champagne/40 text-champagne text-[11px] tracking-widest uppercase hover:border-champagne hover:bg-champagne/10 transition-colors font-semibold rounded-sm inline-flex items-center justify-center gap-2"
            >
              Join Pro waitlist
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2.5 8h11M9.5 3.5 14 8l-4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
