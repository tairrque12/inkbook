"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { captureOnboardingStep } from "@/lib/posthog";

const STYLE_OPTIONS = [
  "Realism", "Portrait", "Black & Grey", "Traditional", "Neo-Traditional",
  "Japanese", "Fine Line", "Blackwork", "Geometric", "Watercolor",
  "Illustrative", "Lettering", "Abstract", "Dotwork", "Tribal",
];

export function ProfileForm({ slug, plan }: { slug: string; plan: string }) {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [instagram, setInstagram] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [error, setError] = useState("");

  function toggleStyle(style: string) {
    setStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (styles.length === 0) {
      setError("Select at least one style.");
      return;
    }
    setError("");

    sessionStorage.setItem(
      "inkbook_profile",
      JSON.stringify({ location, bio, instagram, styles, plan })
    );

    captureOnboardingStep("completed", 3);
    router.push(`/onboarding/${slug}/portfolio?plan=${plan}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      {/* Location */}
      <div>
        <label className="field-label">
          City / Location
        </label>
        <input
          type="text"
          placeholder="Austin, TX"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          required
        />
      </div>

      {/* Bio */}
      <div>
        <label className="field-label">
          About you
        </label>
        <textarea
          placeholder="Tell clients about your style, experience, and what makes your work unique..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={4}
          required
          className="resize-none"
        />
      </div>

      {/* Instagram */}
      <div>
        <label className="field-label">
          Instagram handle
        </label>
        <input
          type="text"
          placeholder="@yourhandle"
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
        />
      </div>

      {/* Styles */}
      <div>
        <label className="block text-xs text-graphite mb-3">
          Tattoo styles <span className="normal-case">(pick all that apply)</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {STYLE_OPTIONS.map((style) => {
            const selected = styles.includes(style);
            return (
              <button
                key={style}
                type="button"
                onClick={() => toggleStyle(style)}
                className={`px-3 py-1.5 text-xs border transition-colors ${
                  selected
                    ? "border-stencil text-stencil bg-sun"
                    : "border-line text-graphite hover:border-ink/40 hover:text-ink"
                }`}
              >
                {style}
              </button>
            );
          })}
        </div>
      </div>

      {error && <p className="text-alarm text-sm">{error}</p>}

      <button
        type="submit"
        className="btn btn-primary"
      >
        Continue →
      </button>
    </form>
  );
}
