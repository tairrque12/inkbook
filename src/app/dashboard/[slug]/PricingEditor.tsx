"use client";

import { useState } from "react";

interface PricingTier {
  label: string;
  price: string;
  deposit: string;
  hours: string;
  description: string;
}

const EMPTY_TIER: PricingTier = { label: "", price: "", deposit: "", hours: "", description: "" };
const TIER_PRESETS = ["Small", "Half Day", "Full Day", "Full Sleeve"];

export function PricingEditor({
  slug,
  initialTiers,
  onSaved,
}: {
  slug: string;
  initialTiers: PricingTier[];
  onSaved?: (tiers: PricingTier[]) => void;
}) {
  const [tiers, setTiers] = useState<PricingTier[]>(
    initialTiers.length > 0 ? initialTiers : [{ ...EMPTY_TIER }]
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function addTier() {
    if (tiers.length >= 4) return;
    setTiers((prev) => [...prev, { ...EMPTY_TIER }]);
    setSaved(false);
  }

  function removeTier(i: number) {
    setTiers((prev) => prev.filter((_, idx) => idx !== i));
    setSaved(false);
  }

  function updateTier(i: number, field: keyof PricingTier, value: string) {
    setTiers((prev) =>
      prev.map((t, idx) => (idx === i ? { ...t, [field]: value } : t))
    );
    setSaved(false);
  }

  async function handleSave() {
    const filled = tiers.filter((t) => t.label.trim() && t.price.trim());
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch(`/api/artists/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pricing: filled }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setSaved(true);
      onSaved?.(filled);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h2 className="text-ink text-xl font-semibold mb-1">Pricing</h2>
        <p className="text-graphite text-sm">
          Define your pricing tiers. These are displayed on your public booking page.
        </p>
      </div>

      {tiers.map((tier, i) => (
        <div key={i} className="rounded-md border border-line bg-sheet p-5 flex flex-col gap-4">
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

      {error && <p className="text-alarm text-xs">{error}</p>}
      {saved && <p className="text-open text-xs">Pricing saved.</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="btn btn-primary self-start px-8"
      >
        {saving ? "Saving…" : "Save pricing"}
      </button>
    </div>
  );
}
