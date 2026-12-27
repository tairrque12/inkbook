"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { captureOnboardingStep } from "@/lib/posthog";

interface PricingTier {
  label: string;
  price: string;
  deposit: string;
  hours: string;
  description: string;
}

const DEFAULT_TIER: PricingTier = {
  label: "",
  price: "",
  deposit: "",
  hours: "",
  description: "",
};

const TIER_PRESETS = ["Small", "Half Day", "Full Day", "Full Sleeve"];

export function PricingForm({ slug, plan }: { slug: string; plan: string }) {
  const router = useRouter();
  const [tiers, setTiers] = useState<PricingTier[]>([{ ...DEFAULT_TIER }]);

  function addTier() {
    if (tiers.length >= 4) return;
    setTiers((prev) => [...prev, { ...DEFAULT_TIER }]);
  }

  function removeTier(i: number) {
    setTiers((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateTier(i: number, field: keyof PricingTier, value: string) {
    setTiers((prev) =>
      prev.map((t, idx) => (idx === i ? { ...t, [field]: value } : t))
    );
  }

  function handleContinue() {
    const filled = tiers.filter((t) => t.label.trim() && t.price.trim());
    if (filled.length > 0) {
      sessionStorage.setItem("inkbook_pricing", JSON.stringify({ tiers: filled }));
    } else {
      sessionStorage.removeItem("inkbook_pricing");
    }
    captureOnboardingStep("completed", 5, { skipped: filled.length === 0 });
    router.push(`/onboarding/${slug}/availability?plan=${plan}`);
  }

  function handleSkip() {
    sessionStorage.removeItem("inkbook_pricing");
    captureOnboardingStep("completed", 5, { skipped: true });
    router.push(`/onboarding/${slug}/availability?plan=${plan}`);
  }

  return (
    <div className="flex flex-col gap-6">
      {tiers.map((tier, i) => (
        <div key={i} className="border border-line p-5 flex flex-col gap-4 relative">
          <div className="flex items-center justify-between gap-2">
            <p className="text-stencil text-xs ">Tier {i + 1}</p>
            {tiers.length > 1 && (
              <button
                type="button"
                onClick={() => removeTier(i)}
                className="text-graphite text-xs hover:text-alarm transition-colors"
              >
                Remove
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">
                Tier name *
              </label>
              <input
                type="text"
                placeholder={TIER_PRESETS[i] ?? "e.g. Half Day"}
                value={tier.label}
                onChange={(e) => updateTier(i, "label", e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">
                Price *
              </label>
              <input
                type="text"
                placeholder="e.g. $300–500"
                value={tier.price}
                onChange={(e) => updateTier(i, "price", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">
                Deposit
              </label>
              <input
                type="text"
                placeholder="e.g. $100"
                value={tier.deposit}
                onChange={(e) => updateTier(i, "deposit", e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">
                Time
              </label>
              <input
                type="text"
                placeholder="e.g. 3–5 hours"
                value={tier.hours}
                onChange={(e) => updateTier(i, "hours", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">
              Description
            </label>
            <input
              type="text"
              placeholder="What's included or typical piece types"
              value={tier.description}
              onChange={(e) => updateTier(i, "description", e.target.value)}
            />
          </div>
        </div>
      ))}

      {tiers.length < 4 && (
        <button
          type="button"
          onClick={addTier}
          className="flex items-center gap-2 text-graphite text-xs hover:text-ink transition-colors py-1"
        >
          <span className="text-base leading-none">+</span> Add another tier
        </button>
      )}

      <div className="flex flex-col gap-3 pt-2">
        <button
          type="button"
          onClick={handleContinue}
          className="btn btn-primary"
        >
          Continue →
        </button>
        <button
          type="button"
          onClick={handleSkip}
          className="h-10 text-graphite text-xs hover:text-ink transition-colors"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}
