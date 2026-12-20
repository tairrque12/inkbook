"use client";

import Image from "next/image";
import { useState, useRef, useEffect, useCallback } from "react";
import { validateImageFiles, MAX_IMAGES } from "@/lib/image-utils";
import type { PortfolioItem } from "@/lib/mock-artists";
import { pieceDisplayTitle, pieceSubtitle } from "@/lib/piece-caption";
import { UpcomingDates, localDateKey, upcomingDateKeys } from "./UpcomingDates";

interface AvailableSlot {
  id: string;
  startsAt: string;
  endsAt: string;
  slotType: string;
}

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const DAY_LABELS = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function AvailabilityCalendar({
  year,
  month,
  availableDates,
  selectedDate,
  onSelect,
}: {
  year: number;
  month: number;
  availableDates: Set<string>;
  selectedDate: string | null;
  onSelect: (date: string) => void;
}) {
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const firstDow    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return (
    <div>
      <p className="text-cream text-sm font-medium mb-4 tracking-wide">
        {MONTH_NAMES[month]} {year}
      </p>

      <div className="grid grid-cols-7 mb-1">
        {DAY_LABELS.map((d) => (
          <div key={d} className="text-center text-[10px] text-[#B0A99E] py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
          const dateStr  = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const isPast   = new Date(year, month, d) < todayMidnight;
          const isOpen   = availableDates.has(dateStr);
          const isChosen = selectedDate === dateStr;

          let cls = "text-[#85817B] cursor-default";
          if (isPast) {
            cls = "text-[#85817B] cursor-default";
          } else if (isChosen) {
            cls = "bg-gold text-black cursor-pointer ring-1 ring-gold";
          } else if (isOpen) {
            cls = "bg-[#26382D] text-[#C1E2CB] hover:bg-[#344C3D] cursor-pointer";
          }

          return (
            <button
              key={d}
              onClick={() => isOpen && !isPast && onSelect(dateStr)}
              disabled={!isOpen || isPast}
              aria-label={dateStr}
              aria-pressed={isChosen}
              className={`aspect-square flex items-center justify-center rounded text-xs min-h-[44px] transition-all select-none ${cls}`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BookingSection({
  availableDates,
  artistName = "Miguel",
  location = "Austin, TX",
  slug = "miguel",
  pinnedReference = null,
  onClearPinned,
  preferredBudget,
  preferredDate,
  onPreferredDateChange,
  hideAvailability = false,
}: {
  availableDates?: string[];
  artistName?: string;
  location?: string;
  slug?: string;
  pinnedReference?: PortfolioItem | null;
  onClearPinned?: () => void;
  preferredBudget?: string;
  /** Controlled preferred date (from MultiMonthCalendar selection). */
  preferredDate?: string | null;
  onPreferredDateChange?: (date: string | null) => void;
  hideAvailability?: boolean;
}) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [slotsLoaded, setSlotsLoaded] = useState(false);

  const [internalSelectedDate, setInternalSelectedDate] = useState<string | null>(null);
  const selectedDate = preferredDate !== undefined ? preferredDate : internalSelectedDate;
  const setSelectedDate = onPreferredDateChange ?? setInternalSelectedDate;

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    idea: "",
    budget: preferredBudget ?? "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "success" | "error">("idle");

  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLElement>(null);

  const fetchSlots = useCallback(() => {
    // When the profile shell already resolved live/mock dates, use them for the
    // legacy inline calendar (hideAvailability skips rendering it entirely).
    if (availableDates !== undefined) {
      const synthetic: AvailableSlot[] = availableDates.map((d) => ({
        id: d,
        startsAt: `${d}T09:00:00`,
        endsAt: `${d}T17:00:00`,
        slotType: "available",
      }));
      setSlots(synthetic);
      setSlotsLoaded(true);
      return;
    }
    // Standalone usage: always hit the live slots API (same source as /admin).
    fetch(`/api/availability/${encodeURIComponent(slug)}`)
      .then((r) => { if (!r.ok) throw new Error("Availability unavailable"); return r.json(); })
      .then((data: { slots?: AvailableSlot[]; live?: boolean }) => {
        // If live is explicitly false, treat as unreachable rather than empty admin calendar
        if (data.live === false) {
          setAvailabilityError(true);
          setSlots([]);
          setSlotsLoaded(true);
          return;
        }
        setSlots(data.slots ?? []);
        setSlotsLoaded(true);
      })
      .catch(() => { setAvailabilityError(true); setSlotsLoaded(true); });
  }, [availableDates, slug]);

  useEffect(() => {
    if (hideAvailability) {
      setSlotsLoaded(true);
      return;
    }
    fetchSlots();
  }, [fetchSlots, hideAvailability]);

  useEffect(() => {
    if (preferredBudget) {
      setForm((prev) => ({ ...prev, budget: preferredBudget }));
    }
  }, [preferredBudget]);

  function handleRequestDate(date: string) {
    setSelectedDate(date);
    formRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const combined = [...images, ...files];
    const error = validateImageFiles(
      combined.map((f) => ({ name: f.name, type: f.type, size: f.size }))
    );
    if (error) {
      setImageError(error);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setImageError(null);
    setImages(combined);
    const newPreviews = files.map((f) => URL.createObjectURL(f));
    setImagePreviews((prev) => [...prev, ...newPreviews]);
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
    setImageError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitState("idle");
    try {
      const imagePayloads = await Promise.all(
        images.map(async (file) => ({
          name: file.name,
          type: file.type,
          data: await fileToBase64(file),
        }))
      );
      const pinnedNote = pinnedReference
        ? `[Pinned portfolio reference: ${pieceDisplayTitle(pinnedReference) || pinnedReference.id} — ${pinnedReference.imageUrl}]`
        : "";
      const message = [pinnedNote, form.message.trim()].filter(Boolean).join("\n\n");
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          message,
          artistSlug: slug,
          preferredDate: selectedDate,
          images: imagePayloads,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setSubmitState("success");
      setForm({ name: "", email: "", phone: "", idea: "", budget: "", message: "" });
      setSelectedDate(null);
      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
      setImages([]);
      setImagePreviews([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setSubmitState("error");
    } finally {
      setSubmitting(false);
    }
  }

  const now = new Date();
  const today = localDateKey(now);
  const upcoming = upcomingDateKeys(slots.map(s => s.startsAt.split("T")[0]), today);
  const availableDatesSet = new Set(upcoming);
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const lastDate = upcoming[upcoming.length - 1];
  const lastMonth = lastDate ? new Date(lastDate + "T12:00:00") : now;
  const maxOffset = Math.max(2, (lastMonth.getFullYear() - now.getFullYear()) * 12 + lastMonth.getMonth() - now.getMonth());

  const pinnedTitle = pinnedReference ? pieceDisplayTitle(pinnedReference) : null;
  const pinnedSub = pinnedReference ? pieceSubtitle(pinnedReference) : null;

  return (
    <div>
      {!hideAvailability && (
        <section id="availability" className="border-t border-white/10 px-5 py-14 sm:px-8 md:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div>
              <h2 className="artist-heading mb-3 text-4xl md:text-5xl">Open dates</h2>
              <p className="mb-8 text-sm text-muted">{location && `${location} · `}Choose a preferred date or send a consultation request.</p>
              {!slotsLoaded ? <p role="status" className="text-muted">Loading availability…</p> :
                availabilityError ? <p role="status" className="text-muted">Availability could not be loaded. You can still request a consultation.</p> :
                upcoming.length ? <UpcomingDates dates={upcoming} selectedDate={selectedDate} onSelect={handleRequestDate}/> :
                <p className="text-muted">No dates currently open. You can still request a consultation with your preferred date.</p>}
              {selectedDate && <p className="mt-4 text-sm text-gold" role="status">Preferred date: {selectedDate}</p>}
              <a href="#book" className="artist-secondary mt-5">Request a consultation ↗</a>
            </div>
            {slotsLoaded && !availabilityError && upcoming.length > 0 && (
              <div className="rounded-md border border-white/15 bg-[#161616] p-4 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <button type="button" aria-label="Previous month" disabled={monthOffset === 0} onClick={() => setMonthOffset(n => Math.max(0,n-1))} className="h-11 w-11 rounded border border-white/20 text-xl disabled:opacity-40">‹</button>
                  <p className="text-sm font-medium">Browse calendar</p>
                  <button type="button" aria-label="Next month" disabled={monthOffset >= maxOffset} onClick={() => setMonthOffset(n => Math.min(maxOffset,n+1))} className="h-11 w-11 rounded border border-white/20 text-xl disabled:opacity-40">›</button>
                </div>
                <AvailabilityCalendar year={month.getFullYear()} month={month.getMonth()} availableDates={availableDatesSet} selectedDate={selectedDate} onSelect={handleRequestDate}/>
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
                  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-[#26382D] ring-1 ring-[#8DA794]"/> Available</span>
                  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-gold"/> Selected</span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Booking Form */}
      <section id="book" ref={formRef} className="border-t border-white/10 py-10 sm:py-14 bg-elevated/40">
        <div className="max-w-2xl mx-auto">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-muted mb-3">Get in touch</p>
            <h2 className="artist-heading text-4xl md:text-5xl text-cream mb-3">Book a free consultation</h2>
            <p className="text-muted text-sm mb-6">
              Tell me about your idea. I&apos;ll get back to you within 24 hours.
            </p>
          </div>

          {pinnedReference && (
            <div
              data-testid="pinned-reference"
              className="mb-6 flex items-center gap-3 rounded-xl border border-champagne/40 bg-canvas p-3"
            >
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#101012]">
                <Image
                  src={pinnedReference.imageUrl}
                  alt={pinnedTitle || "Pinned portfolio reference"}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-champagne">
                  Pinned reference
                </p>
                {pinnedTitle && <p className="truncate text-sm font-semibold text-bone">{pinnedTitle}</p>}
                {pinnedSub && <p className="truncate text-xs text-stone">{pinnedSub}</p>}
              </div>
              {onClearPinned && (
                <button
                  type="button"
                  onClick={onClearPinned}
                  aria-label="Clear pinned reference"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-bone/15 text-lg text-stone"
                >
                  ×
                </button>
              )}
            </div>
          )}

          <div>
          {submitState === "success" ? (
            <div className="border border-green-800 bg-green-950/30 rounded p-6 text-center">
              <p className="text-green-400 text-lg font-medium mb-1">Request sent.</p>
              <p className="text-muted text-sm">{artistName} will be in touch within 24 hours.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="booking-name" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    id="booking-name" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="booking-email" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    id="booking-email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="booking-phone" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Phone (optional)</label>
                  <input
                    type="tel"
                    placeholder="(555) 000-0000"
                    id="booking-phone" value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="booking-date" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Preferred Date</label>
                  <input
                    type="date"
                    id="booking-date" value={selectedDate ?? ""}
                    min={today}
                    onChange={(e) => setSelectedDate(e.target.value || null)}
                    placeholder="Select or enter a date"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="booking-idea" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Tattoo Idea *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe what you have in mind — subject, style, size, placement…"
                  id="booking-idea" value={form.idea}
                  onChange={(e) => setForm({ ...form, idea: e.target.value })}
                  className="resize-none"
                />
              </div>

              <div>
                <label htmlFor="booking-budget" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Budget (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. $500, around $1,000, flexible"
                  id="booking-budget" value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="booking-message" className="block text-xs text-muted mb-1.5 uppercase tracking-wider">Additional Notes</label>
                <textarea
                  rows={3}
                  placeholder="Anything else I should know — reference images, scheduling constraints, etc."
                  id="booking-message" value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-muted mb-1.5 uppercase tracking-wider">
                  Reference Images{" "}
                  <span className="normal-case tracking-normal text-muted">
                    (optional · up to 3 · JPEG or PNG · 10MB each)
                  </span>
                </label>

                {imagePreviews.length > 0 && (
                  <div className="flex flex-wrap gap-3 mb-3">
                    {imagePreviews.map((src, i) => (
                      <div key={i} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Reference ${i + 1}`}
                          className="w-20 h-20 object-cover rounded border border-border"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(i)}
                          aria-label={`Remove image ${i + 1}`}
                          className="absolute -top-2 -right-2 w-11 h-11 bg-[#333] text-cream rounded-full flex items-center justify-center text-xs leading-none hover:bg-red-800 transition-colors"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {images.length < MAX_IMAGES && (
                  <label className="flex items-center justify-center gap-2 h-11 px-4 border border-dashed border-border rounded cursor-pointer text-muted text-sm hover:border-[#444] hover:text-cream transition-colors">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                      <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    Add {images.length > 0 ? "another" : "a"} reference image
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      multiple
                      capture={undefined}
                      className="sr-only"
                      onChange={handleImageChange}
                    />
                  </label>
                )}

                {imageError && (
                  <p className="text-red-400 text-xs mt-1.5">{imageError}</p>
                )}
              </div>

              {submitState === "error" && (
                <p className="text-red-400 text-sm">
                  Something went wrong. Please try again or email directly.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="artist-primary mt-2 min-h-14 disabled:opacity-50"
              >
                {submitting ? "Sending…" : "Send Request"}
              </button>
            </form>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
