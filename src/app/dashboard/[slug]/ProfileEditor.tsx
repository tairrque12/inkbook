"use client";

import { useState, type FormEvent } from "react";

export interface ProfileFields {
  name: string;
  location: string;
  bio: string;
  instagram: string;
  styles: string[];
}

export function ProfileEditor({
  slug,
  initial,
  onSaved,
}: {
  slug: string;
  initial: ProfileFields;
  onSaved: (profile: ProfileFields) => void;
}) {
  const [profile, setProfile] = useState(initial);
  const [styles, setStyles] = useState(initial.styles.join(", "));
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  const set = (field: "name" | "location" | "bio" | "instagram") => (e: { target: { value: string } }) => {
    setProfile((p) => ({ ...p, [field]: e.target.value }));
    setState("idle");
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const next = {
      ...profile,
      name: profile.name.trim(),
      styles: styles.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8),
    };
    setState("saving");
    setError("");
    try {
      const res = await fetch(`/api/artists/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      onSaved(next);
      setState("saved");
    } catch (err) {
      setState("idle");
      setError((err instanceof Error && err.message) || "Your profile didn't save. Please try again.");
    }
  }

  return (
    <form onSubmit={save} className="flex max-w-2xl flex-col gap-5">
      <label className="field-label">
        Name on your page
        <input required maxLength={80} value={profile.name} onChange={set("name")} className="mt-1.5 font-normal" />
      </label>
      <label className="field-label">
        City
        <input maxLength={80} value={profile.location} onChange={set("location")} placeholder="Austin, TX" className="mt-1.5 font-normal" />
      </label>
      <label className="field-label">
        About you
        <textarea rows={5} maxLength={1500} value={profile.bio} onChange={set("bio")} className="mt-1.5 font-normal" />
      </label>
      <label className="field-label">
        Styles, separated by commas
        <input value={styles} onChange={(e) => { setStyles(e.target.value); setState("idle"); }} placeholder="Fine line, Botanical" className="mt-1.5 font-normal" />
      </label>
      <label className="field-label">
        Instagram
        <input value={profile.instagram} onChange={set("instagram")} placeholder="@you" className="mt-1.5 font-normal" />
      </label>
      {error && <p role="alert" className="text-alarm">{error}</p>}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={state === "saving"} className="btn btn-primary">
          {state === "saving" ? "Saving…" : "Save profile"}
        </button>
        {state === "saved" && <span role="status" className="text-[15px] font-semibold text-open">Saved.</span>}
      </div>
    </form>
  );
}
