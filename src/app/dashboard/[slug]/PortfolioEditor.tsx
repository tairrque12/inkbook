"use client";

import { useState, useRef } from "react";
import { captureArtistMilestone } from "@/lib/posthog";

import type { PortfolioItem } from "@/lib/mock-artists";

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const MAX_IMAGES = 15;

export function PortfolioEditor({
  slug,
  initialItems,
  onChange,
}: {
  slug: string;
  initialItems: PortfolioItem[];
  onChange?: (items: PortfolioItem[]) => void;
}) {
  const [items, setItems] = useState<PortfolioItem[]>(initialItems);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const toAdd = Array.from(files).slice(0, MAX_IMAGES - items.length);

    const invalid = toAdd.find(
      (f) => !["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > MAX_FILE_SIZE
    );
    if (invalid) {
      setError("Only JPEG, PNG, and WebP files under 8MB are accepted.");
      return;
    }

    setError("");
    setUploading(true);

    const uploaded: PortfolioItem[] = [];
    for (const file of toAdd) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch(`/api/artists/${slug}/portfolio`, {
          method: "POST",
          body: formData,
        });
        if (res.ok) {
          const data = await res.json();
          uploaded.push({ id: `p${Date.now()}-${Math.random().toString(36).slice(2)}`, imageUrl: data.url });
        } else {
          const data = await res.json();
          setError(data.error ?? "Upload failed for one or more files.");
        }
      } catch {
        setError("Network error uploading one or more files.");
      }
    }

    if (uploaded.length > 0) {
      const updated = [...items, ...uploaded];
      setItems(updated);
      const saved = await savePortfolio(updated);
      if (saved && items.length === 0) captureArtistMilestone("artist_first_piece_uploaded", slug);
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function removeItem(id: string) {
    const updated = items.filter((i) => i.id !== id);
    setItems(updated);
    await savePortfolio(updated);
  }

  async function savePortfolio(portfolio: PortfolioItem[]) {
    setError("");
    try {
      const res = await fetch(`/api/artists/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolio }),
      });
      if (!res.ok) throw new Error();
      onChange?.(portfolio);
      return true;
    } catch {
      setError("Your last change didn't save. Please try again.");
      return false;
    }
  }

  function edit(id: string, field: "title" | "placement" | "style", value: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, [field]: value } : i)));
  }

  async function makeCover(id: string) {
    const updated = items.map((i) => ({ ...i, featured: i.id === id }));
    setItems(updated);
    await savePortfolio(updated);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-ink text-xl font-semibold mb-1">Portfolio</h2>
        <p className="text-graphite text-sm">
          {items.length === 0
            ? "No photos yet. Upload your work to show clients what you do."
            : `${items.length} photo${items.length !== 1 ? "s" : ""}, visible on your profile. Captions save as you go.`}
        </p>
      </div>

      {/* Grid */}
      {items.length > 0 && (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={item.id} className="rounded-md border border-line bg-sheet p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl} alt={item.title || `Photo ${i + 1}`} className="aspect-[4/5] w-full rounded-md object-cover" />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(
                  [
                    ["title", "What it is", "col-span-2"],
                    ["placement", "Placement", ""],
                    ["style", "Style", ""],
                  ] as const
                ).map(([field, label, span]) => (
                  <input
                    key={field}
                    className={span}
                    aria-label={`${label}, photo ${i + 1}`}
                    placeholder={label}
                    maxLength={60}
                    value={item[field] ?? ""}
                    onChange={(e) => edit(item.id, field, e.target.value)}
                    onBlur={() => savePortfolio(items)}
                  />
                ))}
              </div>
              <div className="mt-1 flex justify-between">
                <button type="button" disabled={item.featured} onClick={() => makeCover(item.id)} className="btn btn-quiet -ml-2 text-sm">
                  {item.featured ? "Cover photo" : "Use as cover"}
                </button>
                <button type="button" onClick={() => removeItem(item.id)} className="btn -mr-2 px-3 text-sm text-alarm hover:underline">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Upload area */}
      {items.length < MAX_IMAGES && (
        <label
          className={`flex items-center justify-center gap-2 h-12 px-4 border border-dashed border-line rounded cursor-pointer text-sm transition-colors ${
            uploading
              ? "text-graphite pointer-events-none"
              : "text-graphite hover:border-ink/40 hover:text-ink"
          }`}
        >
          {uploading ? (
            "Uploading…"
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              {items.length === 0 ? "Upload photos" : `Add more (${items.length}/${MAX_IMAGES})`}
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading}
            className="sr-only"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
      )}

      <p className="text-graphite text-xs">
        Up to {MAX_IMAGES} photos · JPEG, PNG, or WebP · 8MB max each
      </p>

      {error && <p className="text-alarm text-sm">{error}</p>}
    </div>
  );
}
