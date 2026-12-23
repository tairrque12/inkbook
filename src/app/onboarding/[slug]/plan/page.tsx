"use client";

import { useState } from "react";
import Link from "next/link";
import { Wordmark } from "@/app/SiteChrome";
import { useParams } from "next/navigation";

const FREE_FEATURES = [
  "Hosted booking page",
  "Consultation request form",
  "Availability calendar",
  "Pricing guide",
  "Email notifications",
];

const PRO_FEATURES = [
  "Everything in Free",
  "Direct Stripe deposit collection",
  "Client dashboard",
  "Priority support",
  "AI booking agent — handles client chats & bookings for you",
  "Tattoo visualizer — customers preview your art on their body before the appointment",
  "Done-for-you marketing — we run campaigns on your behalf to grow your client base",
];

export default function PlanPage() {
  const { slug } = useParams<{ slug: string }>();
  const [betaEmail, setBetaEmail] = useState("");
  const [betaSubmitted, setBetaSubmitted] = useState(false);

  function handleBetaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!betaEmail.trim()) return;
    setBetaSubmitted(true);
  }

  return (
    <main className="bg-paper min-h-screen flex flex-col">
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-2xl">
          <p className="text-xs text-graphite mb-4">Step 2 of 6</p>
          <h1 className="font-display text-[34px] font-semibold leading-none text-ink mb-2">Choose your plan.</h1>
          <p className="text-graphite text-sm mb-12">
            Free forever. Pro is coming soon.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Free */}
            <div className="border border-line p-8 flex flex-col gap-6">
              <div>
                <p className="text-xs text-graphite mb-3">Free</p>
                <div className="flex items-end gap-1.5">
                  <p className="text-ink text-5xl">$0</p>
                  <p className="text-graphite text-sm mb-1.5">/mo</p>
                </div>
              </div>
              <div className="border-t border-line pt-5 flex flex-col gap-3">
                {FREE_FEATURES.map((f) => (
                  <div key={f} className="flex items-center gap-3">
                    <span className="text-stencil text-xs shrink-0">✓</span>
                    <span className="text-graphite text-sm">{f}</span>
                  </div>
                ))}
              </div>
              <Link
                href={`/onboarding/${slug}/profile?plan=free`}
                className="mt-auto inline-flex items-center justify-center h-11 bg-ink text-white text-xs hover:bg-ink/90 transition-colors font-semibold"
              >
                Start free
              </Link>
            </div>

            {/* Pro — coming soon */}
            <div className="border border-stencil/40 p-8 flex flex-col gap-6 relative">
              <div className="absolute top-5 right-5">
                <span className="text-xs bg-stencil/10 text-stencil px-3 py-1.5 border border-stencil/20">
                  Coming Soon
                </span>
              </div>

              <div>
                <p className="text-xs text-stencil mb-3">Pro</p>
                <div className="flex items-end gap-1.5">
                  <p className="text-ink text-5xl">$19</p>
                  <p className="text-graphite text-sm mb-1.5">/mo</p>
                </div>
              </div>

              <div className="border-t border-line pt-5 flex flex-col gap-3">
                {PRO_FEATURES.map((f) => (
                  <div key={f} className="flex items-start gap-3">
                    <span className="text-stencil text-xs shrink-0 mt-0.5">✓</span>
                    <span className="text-sm leading-snug">
                      {f.startsWith("AI") ? (
                        <>
                          <span className="text-stencil">AI booking agent</span>
                          <span className="text-graphite"> — handles client chats &amp; bookings for you</span>
                        </>
                      ) : f.startsWith("Tattoo") ? (
                        <>
                          <span className="text-stencil">Tattoo visualizer</span>
                          <span className="text-graphite"> — customers preview your art on their body before the appointment</span>
                        </>
                      ) : f.startsWith("Done") ? (
                        <>
                          <span className="text-stencil">Done-for-you marketing</span>
                          <span className="text-graphite"> — we run campaigns on your behalf to grow your client base</span>
                        </>
                      ) : (
                        <span className="text-graphite">{f}</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>

              {/* Beta signup */}
              <div className="mt-auto border-t border-line pt-5">
                {betaSubmitted ? (
                  <div className="flex flex-col gap-2 py-1">
                    <span className="text-stencil text-lg leading-none">✓</span>
                    <p className="text-ink text-sm">You&apos;re on the beta list.</p>
                    <p className="text-graphite text-xs">
                      We&apos;ll email <span className="text-ink">{betaEmail}</span> when Pro launches.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleBetaSubmit} className="flex flex-col gap-3">
                    <p className="text-graphite text-xs leading-relaxed">
                      Get early access when Pro launches — join the beta.
                    </p>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={betaEmail}
                      onChange={(e) => setBetaEmail(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="h-11 bg-stencil/10 border border-stencil/40 text-stencil text-xs hover:bg-stencil/20 transition-colors font-semibold"
                    >
                      Join Pro beta →
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
