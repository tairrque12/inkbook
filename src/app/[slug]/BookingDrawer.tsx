"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import type { PortfolioItem, PricingTier } from "@/lib/mock-artists";
import {
  compressImageForUpload,
  MAX_IMAGES,
  validateImageFiles,
} from "@/lib/image-utils";
import {
  formatNextOpenDate,
  pieceDisplayPlacement,
  pieceDisplayTitle,
} from "@/lib/piece-caption";
import { buildRollingMonths, formatOpenDateChip } from "@/lib/live-availability";
import { localDateKey } from "./UpcomingDates";
import { MultiMonthCalendar } from "./MultiMonthCalendar";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

const PLACEMENTS = [
  "Forearm",
  "Upper Arm",
  "Chest",
  "Back",
  "Leg",
  "Full Sleeve",
  "Other",
] as const;

export type BookingDrawerStep = 1 | 2 | 3;

export interface BookingDrawerProps {
  open: boolean;
  onClose: () => void;
  artistName: string;
  artistSlug: string;
  location?: string;
  pricing?: PricingTier[];
  openDates: string[];
  syncedLive?: boolean;
  availabilityLoading?: boolean;
  availabilityError?: boolean;
  pinnedReference?: PortfolioItem | null;
  onClearPinned?: () => void;
  onChangePinned?: () => void;
  initialStep?: BookingDrawerStep;
  initialPlacement?: string | null;
  initialTier?: PricingTier | null;
  initialDate?: string | null;
  initialFlexible?: boolean;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  now?: Date;
}

function formatTierPrice(tier: PricingTier): string {
  let p = tier.price.trim();
  if (/small/i.test(tier.label) && /^\$\d+$/.test(p)) return `${p} min`;
  if (/sleeve/i.test(tier.label)) {
    p = p.replace(/–\$/g, "–").replace(/-\$/g, "–");
    if (!/\/ea/i.test(p)) p = `${p}/ea`;
  }
  return p;
}

function formatTierMeta(tier: PricingTier): string {
  const hours = tier.hours?.trim() ?? "";
  const shortHours = hours
    .replace(/\s*hours?/i, " hrs")
    .replace(/\s*full day sessions?/i, "×")
    .replace(/full day/i, "");
  const dep = tier.deposit?.trim() ?? "";
  const depShort = dep
    ? /sleeve/i.test(tier.label)
      ? `${dep.replace(/\s*deposit.*/i, "")} dep/ea`
      : `${dep.replace(/\s*deposit.*/i, "")} dep.`
    : "";
  if (shortHours && depShort) return `${shortHours} · ${depShort}`;
  return shortHours || depShort;
}

function shortPrice(price: string): string {
  return price
    .replace(/\$(\d),(\d{3})/g, "$$$1k")
    .replace(/\$(\d+)\s*[–-]\s*\$?(\d),(\d{3})/g, "$$$1–$$$2k")
    .replace(/\/ea/i, "")
    .trim();
}

function IconClose() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <line x1="18" y1="6" x2="6" y2="18" strokeLinecap="round" />
      <line x1="6" y1="6" x2="18" y2="18" strokeLinecap="round" />
    </svg>
  );
}

function IconBack() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <polyline points="15 18 9 12 15 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BookingDrawer({
  open,
  onClose,
  artistName,
  artistSlug,
  location,
  pricing,
  openDates,
  syncedLive = false,
  availabilityLoading = false,
  availabilityError = false,
  pinnedReference = null,
  onClearPinned,
  onChangePinned,
  initialStep = 1,
  initialPlacement = null,
  initialTier = null,
  initialDate = null,
  initialFlexible = false,
  selectedDate,
  onSelectDate,
  restoreFocusRef,
  now = new Date(),
}: BookingDrawerProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<BookingDrawerStep>(initialStep);
  const [placement, setPlacement] = useState<string | null>(initialPlacement);
  const [selectedTier, setSelectedTier] = useState<PricingTier | null>(initialTier);
  const [flexible, setFlexible] = useState(initialFlexible);
  const [idea, setIdea] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "success" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const tiers = useMemo(
    () => pricing?.filter((t) => t.label?.trim() && t.price?.trim()) ?? [],
    [pricing]
  );

  // Reset / sync only when the drawer opens (not when parent date/tier props change mid-flow)
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!open) {
      wasOpen.current = false;
      return;
    }
    if (wasOpen.current) return;
    wasOpen.current = true;

    setStep(initialStep);
    setPlacement(
      initialPlacement ??
        (pinnedReference ? pieceDisplayPlacement(pinnedReference.placement) : null)
    );
    setSelectedTier(initialTier);
    setFlexible(initialFlexible);
    if (initialDate) onSelectDate(initialDate);
    setSubmitState("idle");
    setSubmitError(null);
    setIdea("");
    setName("");
    setEmail("");
    setPhone("");
    setImageError(null);
    setImages([]);
    setImagePreviews((prev) => {
      prev.forEach((u) => URL.revokeObjectURL(u));
      return [];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open-edge sync only
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const opener = restoreFocusRef?.current ?? null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, [open, restoreFocusRef]);

  useEffect(() => {
    if (!open) return;

    function focusables() {
      return Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab") {
        const nodes = focusables();
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !dialogRef.current?.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, step]);

  const pinnedTitle = pinnedReference ? pieceDisplayTitle(pinnedReference) : null;
  const todayKey = localDateKey(now);
  const openSet = useMemo(
    () => new Set(openDates.filter((d) => d >= todayKey)),
    [openDates, todayKey]
  );
  const months = useMemo(() => buildRollingMonths(openSet, now, 4), [openSet, now]);
  const nextMonthWithOpen = useMemo(() => {
    const afterFirst = months.slice(1).find((m) => m.openCount > 0);
    return afterFirst ?? null;
  }, [months]);

  const estimatePrice = selectedTier ? formatTierPrice(selectedTier) : null;
  const estimateDeposit = selectedTier?.deposit?.trim() || null;
  const canContinueStep1 = Boolean(placement && (tiers.length === 0 || selectedTier));
  const canContinueStep2 = flexible || Boolean(selectedDate);

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const combined = [...images, ...files].slice(0, MAX_IMAGES);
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
    setImagePreviews((prev) => [...prev, ...newPreviews].slice(0, MAX_IMAGES));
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

  async function uploadReferences(): Promise<string[]> {
    if (images.length === 0) return [];
    const urls: string[] = [];
    for (const file of images) {
      const compressed = await compressImageForUpload(file);
      const form = new FormData();
      form.set("artistSlug", artistSlug);
      form.set("file", compressed);
      const res = await fetch("/api/contact/upload", { method: "POST", body: form });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Could not upload reference image. Please try again.");
      }
      const data = (await res.json()) as { url: string };
      urls.push(data.url);
    }
    return urls;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || uploading) return;
    setSubmitting(true);
    setUploading(true);
    setSubmitError(null);
    setSubmitState("idle");
    try {
      const referenceUrls = await uploadReferences();
      setUploading(false);
      const sessionTier = selectedTier
        ? `${selectedTier.label} · ${selectedTier.price}`
        : undefined;
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || undefined,
          idea,
          placement: placement || undefined,
          sessionTier,
          budget: sessionTier,
          preferredDate: flexible ? null : selectedDate,
          flexibleDates: flexible,
          artistSlug,
          message: "",
          pinnedReference: pinnedReference
            ? {
                title: pieceDisplayTitle(pinnedReference) || pinnedReference.id,
                imageUrl: pinnedReference.imageUrl,
              }
            : undefined,
          referenceUrls,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Failed to send request");
      }
      setSubmitState("success");
      imagePreviews.forEach((u) => URL.revokeObjectURL(u));
      setImages([]);
      setImagePreviews([]);
    } catch (err) {
      setSubmitState("error");
      setSubmitError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  }

  if (!open) return null;

  const stepMeta =
    step === 1
      ? { kicker: "Step 1 of 3 · Your Piece", title: "Scope & Estimate" }
      : step === 2
        ? { kicker: "Step 2 of 3 · Live Calendar", title: "Pick Your Date" }
        : { kicker: "Step 3 of 3 · Finalize Request", title: "Idea, Refs & Details" };

  const summaryLeft = [
    selectedTier?.label,
    placement,
    flexible ? "Flexible dates" : selectedDate ? formatNextOpenDate(selectedDate) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const depositAmount = estimateDeposit?.replace(/\s*deposit.*/i, "").trim() || "$100";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6"
      role="presentation"
      data-testid="booking-drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="booking-drawer"
        className="flex h-[min(100dvh,900px)] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] border border-bone/15 bg-canvas sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-bone/10 px-4 pb-2.5 pt-3">
          <div className="mb-3 grid grid-cols-3 gap-1.5" aria-hidden>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-[3.5px] rounded-full ${n <= step ? "bg-champagne" : "bg-[#2C2B2E]"}`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-2.5">
            {step > 1 ? (
              <button
                type="button"
                aria-label={`Back to step ${step - 1}`}
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#756F66] bg-[#1B1B1F] text-bone"
              >
                <IconBack />
              </button>
            ) : (
              <span className="w-11 shrink-0" aria-hidden />
            )}
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-champagne">
                {stepMeta.kicker}
              </p>
              <h2 id={titleId} className="font-serif text-[22px] font-medium leading-tight text-bone">
                {stepMeta.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label="Close booking drawer"
              onClick={onClose}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#756F66] bg-[#1B1B1F] text-bone"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {submitState === "success" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="font-serif text-2xl text-bone">Request sent</p>
            <p className="text-sm text-stone">
              {artistName} will review your brief and confirm fit &amp; date. No payment today.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex min-h-12 items-center justify-center rounded-full bg-champagne px-6 text-sm font-bold text-canvas"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
              {step === 1 && (
                <div className="flex flex-col gap-4" data-testid="booking-step-1">
                  {pinnedReference && (
                    <div
                      data-testid="pinned-reference-pill"
                      className="flex items-center gap-2.5 rounded-[14px] border border-champagne/40 bg-elevated p-2 pl-2"
                    >
                      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[9px] bg-[#101012]">
                        <Image
                          src={pinnedReference.imageUrl}
                          alt={pinnedTitle || "Pinned portfolio reference"}
                          fill
                          sizes="44px"
                          className="object-cover object-[center_20%]"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-champagne">
                          Inspired by
                        </p>
                        <p className="truncate text-[13px] font-semibold text-bone">
                          {pinnedTitle || "Portfolio piece"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClearPinned?.();
                          onChangePinned?.();
                        }}
                        className="inline-flex min-h-11 min-w-14 items-center justify-center px-2.5 text-xs font-semibold text-stone"
                      >
                        Change
                      </button>
                    </div>
                  )}

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[13px] font-bold text-bone">Where on your body?</p>
                      <span className="text-[11.5px] font-medium text-stone">Select one</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {PLACEMENTS.map((p) => {
                        const on = placement === p;
                        return (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPlacement(p)}
                            className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-[13px] font-semibold ${
                              on
                                ? "border-champagne bg-[rgba(212,175,106,0.14)] text-champagne"
                                : "border-[#756F66] bg-[#1B1B1F] text-bone"
                            }`}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[13px] font-bold text-bone">Session &amp; Size</p>
                      <span className="text-[11.5px] font-medium text-stone">
                        {tiers.length ? `${artistName}'s tiers` : "Quote after review"}
                      </span>
                    </div>
                    {tiers.length === 0 ? (
                      <p role="status" className="rounded-xl border border-bone/10 bg-elevated px-4 py-3 text-sm text-stone">
                        Pricing hasn&apos;t been published yet. {artistName} will confirm your quote
                        after reviewing your idea.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {tiers.map((tier) => {
                          const on = selectedTier?.label === tier.label;
                          return (
                            <button
                              key={tier.label}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setSelectedTier(tier)}
                              className={`relative flex min-h-[92px] flex-col justify-between rounded-[13px] border px-3 py-2.5 text-left ${
                                on
                                  ? "border-[1.5px] border-champagne bg-[rgba(212,175,106,0.11)]"
                                  : "border-[#756F66] bg-elevated"
                              }`}
                            >
                              {on && (
                                <span
                                  className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-champagne"
                                  aria-hidden
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0A0A0B" strokeWidth="3">
                                    <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </span>
                              )}
                              <div>
                                <p className="text-sm font-bold text-bone">{tier.label}</p>
                                <p className="mt-0.5 text-[13.5px] font-bold text-champagne">
                                  {formatTierPrice(tier)}
                                </p>
                              </div>
                              <p className="mt-1 text-[11px] text-stone">{formatTierMeta(tier)}</p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className="mt-2.5 text-xs leading-relaxed text-stone">
                      Not sure which session fits? Pick your best guess — {artistName} confirms exact
                      timing &amp; quote after reviewing your idea.
                    </p>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-3.5" data-testid="booking-step-2">
                  <MultiMonthCalendar
                    artistName={artistName}
                    location={location}
                    openDates={openDates}
                    selectedDate={selectedDate}
                    onSelectDate={(d) => {
                      setFlexible(false);
                      onSelectDate(d);
                    }}
                    onRequestFlexible={() => setFlexible(true)}
                    syncedLive={syncedLive}
                    loading={availabilityLoading}
                    error={availabilityError}
                    now={now}
                    embedded
                  />

                  {nextMonthWithOpen && nextMonthWithOpen.openDates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2" data-testid="next-month-quick-jumps">
                      <span className="text-[11.5px] font-semibold text-stone whitespace-nowrap">
                        {nextMonthWithOpen.label} open:
                      </span>
                      {nextMonthWithOpen.openDates.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            setFlexible(false);
                            onSelectDate(d);
                          }}
                          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[10px] border border-champagne bg-[#1B1B1F] px-2.5 text-xs font-semibold text-bone"
                        >
                          {formatOpenDateChip(d)}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-bone/10 bg-elevated px-3 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-bone">I&apos;m flexible on dates</p>
                      <p className="text-[11px] text-stone">
                        Let {artistName} suggest nearby openings
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={flexible}
                      aria-label="I'm flexible on dates"
                      onClick={() => setFlexible((v) => !v)}
                      className="inline-flex h-11 w-[50px] shrink-0 items-center justify-end"
                    >
                      <span
                        className={`flex h-[26px] w-[46px] items-center rounded-full border p-0.5 transition-colors ${
                          flexible
                            ? "justify-end border-champagne bg-champagne"
                            : "justify-start border-[#756F66] bg-[#2C2B30]"
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full ${flexible ? "bg-canvas" : "bg-bone"}`}
                        />
                      </span>
                    </button>
                  </div>

                  <p className="text-center text-[11.5px] leading-relaxed text-stone">
                    Requesting a date doesn&apos;t lock it yet — {artistName} confirms first.
                  </p>
                </div>
              )}

              {step === 3 && (
                <form
                  id="booking-drawer-form"
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-4"
                  data-testid="booking-step-3"
                >
                  <div className="flex items-center justify-between gap-2 rounded-full border border-champagne/40 bg-elevated px-3.5 py-2.5 text-[12.5px] font-semibold text-bone">
                    <span className="min-w-0 truncate">{summaryLeft || "Your request"}</span>
                    {estimatePrice && (
                      <span className="shrink-0 text-champagne">{shortPrice(estimatePrice)}</span>
                    )}
                  </div>

                  <div>
                    <label htmlFor="drawer-idea" className="mb-1.5 block text-[13px] font-semibold text-bone">
                      Your Tattoo Idea <span className="text-champagne">*</span>
                    </label>
                    <textarea
                      id="drawer-idea"
                      required
                      rows={4}
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      placeholder={`Tell ${artistName} what you have in mind, style details, or if it's a cover-up...`}
                      className="w-full resize-none rounded-xl border border-[#756F66] bg-[#1B1B1F] px-3 py-3 text-sm text-bone placeholder:text-stone focus:border-champagne focus:outline-none"
                    />
                  </div>

                  <div>
                    <p className="mb-1.5 text-[13px] font-semibold text-bone">
                      Reference Images{" "}
                      <span className="font-medium text-stone">
                        ({pinnedReference ? "1 pinned · " : ""}up to 3, 10MB each)
                      </span>
                    </p>
                    <div className="flex gap-2.5">
                      {pinnedReference && (
                        <div className="relative h-[88px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-champagne/40">
                          <Image
                            src={pinnedReference.imageUrl}
                            alt={pinnedTitle || "Pinned reference"}
                            fill
                            sizes="72px"
                            className="object-cover"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-champagne/95 py-0.5 text-center text-[10px] font-bold text-canvas">
                            Pinned
                          </span>
                        </div>
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        {imagePreviews.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {imagePreviews.map((src, i) => (
                              <div key={src} className="relative h-16 w-16 overflow-hidden rounded-lg border border-bone/15">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={src} alt={`Upload ${i + 1}`} className="h-full w-full object-cover" />
                                <button
                                  type="button"
                                  aria-label={`Remove image ${i + 1}`}
                                  onClick={() => removeImage(i)}
                                  className="absolute right-0.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-canvas/90 text-xs text-bone"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        {images.length < MAX_IMAGES && (
                          <label className="flex min-h-[72px] cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[#756F66] bg-[#1B1B1F] px-3 py-2">
                            <span className="text-champagne" aria-hidden>
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <line x1="12" y1="5" x2="12" y2="19" strokeLinecap="round" />
                                <line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" />
                              </svg>
                            </span>
                            <span>
                              <span className="block text-[12.5px] font-semibold text-bone">
                                Add up to {MAX_IMAGES} photos
                              </span>
                              <span className="block text-[10.5px] text-stone">
                                JPEG, PNG, or WebP · 10MB max
                              </span>
                            </span>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              className="sr-only"
                              onChange={handleImageChange}
                            />
                          </label>
                        )}
                        {imageError && <p className="text-xs text-red-400">{imageError}</p>}
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[13px] font-semibold text-bone">
                      Contact Details{" "}
                      <span className="font-medium text-stone">(No account required)</span>
                    </p>
                    <div className="flex flex-col gap-2">
                      <input
                        type="text"
                        required
                        aria-label="Full Name"
                        placeholder="Full Name *"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-[#756F66] bg-[#1B1B1F] px-3 text-sm text-bone placeholder:text-stone focus:border-champagne focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="email"
                          required
                          aria-label="Email"
                          placeholder="Email *"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="min-h-11 w-full rounded-xl border border-[#756F66] bg-[#1B1B1F] px-3 text-sm text-bone placeholder:text-stone focus:border-champagne focus:outline-none"
                        />
                        <input
                          type="tel"
                          aria-label="Phone (optional)"
                          placeholder="Phone (optional)"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="min-h-11 w-full rounded-xl border border-[#756F66] bg-[#1B1B1F] px-3 text-sm text-bone placeholder:text-stone focus:border-champagne focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-champagne/35 bg-elevated px-3 py-2.5">
                    <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-champagne">
                      What happens next
                    </p>
                    <ol className="flex flex-col gap-1.5 text-[11.5px] text-stone">
                      <li className="flex items-baseline gap-2">
                        <span className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full border border-champagne text-[10px] font-bold text-champagne">
                          1
                        </span>
                        <span>
                          <strong className="font-semibold text-bone">{artistName} reviews your brief</strong>{" "}
                          and confirms fit &amp; date.
                        </span>
                      </li>
                      <li className="flex items-baseline gap-2">
                        <span className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full border border-champagne text-[10px] font-bold text-champagne">
                          2
                        </span>
                        <span>
                          <strong className="font-semibold text-bone">
                            Stripe link for {depositAmount} deposit
                          </strong>{" "}
                          sent only after approval.
                        </span>
                      </li>
                      <li className="flex items-baseline gap-2">
                        <span className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full border border-champagne text-[10px] font-bold text-champagne">
                          3
                        </span>
                        <span>
                          <strong className="font-semibold text-bone">Date locked</strong> &amp; studio
                          prep guide sent to your inbox.
                        </span>
                      </li>
                    </ol>
                  </div>

                  {(submitState === "error" || submitError) && (
                    <p className="text-sm text-red-400" role="alert">
                      {submitError || "Something went wrong. Please try again."}
                    </p>
                  )}
                </form>
              )}
            </div>

            <div
              className="shrink-0 border-t border-bone/10 bg-elevated px-4 pt-3"
              style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
            >
              {step === 1 && (
                <>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone">
                        Estimated Total
                      </p>
                      <p className="text-base font-bold text-bone">
                        {estimatePrice ?? "Quote after review"}
                      </p>
                    </div>
                    <p className="text-right text-[11.5px] font-semibold text-champagne">
                      {estimateDeposit ? (
                        <>
                          {estimateDeposit.replace(/\s*deposit.*/i, "")} deposit
                          <br />
                          only after approval
                        </>
                      ) : (
                        <>
                          Deposit
                          <br />
                          only after approval
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canContinueStep1}
                    onClick={() => setStep(2)}
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-champagne text-sm font-bold text-canvas disabled:opacity-40"
                  >
                    Choose a Date →
                  </button>
                </>
              )}

              {step === 2 && (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-stone">
                      Selected
                    </p>
                    <p className="truncate text-[13.5px] font-bold text-bone">
                      {flexible
                        ? "Flexible dates"
                        : selectedDate
                          ? formatNextOpenDate(selectedDate)
                          : "Pick a date"}
                      {selectedTier ? ` · ${selectedTier.label}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canContinueStep2}
                    onClick={() => setStep(3)}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-champagne px-4 text-sm font-bold text-canvas disabled:opacity-40"
                  >
                    Add Idea &amp; Photos →
                  </button>
                </div>
              )}

              {step === 3 && (
                <>
                  <button
                    type="submit"
                    form="booking-drawer-form"
                    disabled={submitting || uploading}
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-champagne text-sm font-bold text-canvas disabled:opacity-50"
                  >
                    {submitting || uploading ? "Sending…" : "Send Consultation Request"}
                  </button>
                  <p className="mt-1.5 text-center text-[11.5px] text-stone">
                    No payment today · Applied toward your final session
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
