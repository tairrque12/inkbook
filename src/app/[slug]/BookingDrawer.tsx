"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import type { PortfolioItem, PricingTier } from "@/lib/mock-artists";
import {
  compressImageForUpload,
  MAX_IMAGES,
  validateImageFiles,
} from "@/lib/image-utils";
import { safeImageSrc } from "@/lib/safe-image-src";
import {
  formatNextOpenDate,
  pieceDisplayPlacement,
  pieceDisplayTitle,
} from "@/lib/piece-caption";
import { buildRollingMonths } from "@/lib/live-availability";
import { localDateKey } from "./UpcomingDates";
import { captureBookingEvent, type BookingEntryPoint, type BookingStepName } from "@/lib/posthog";
import { BookingTicket, PieceArt } from "./BookingTicket";
import { recommendTier, zoneLabel, zonePlacement, type TattooBrief } from "@/lib/brief";
import { BodyMap, type BodySpot } from "../BodyMap";
import { PlacementSearch } from "../PlacementSearch";
import { SizeRuler } from "../SizeRuler";
import { TryItOn } from "../TryItOn";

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

export type BookingDrawerStep = 1 | 2 | 3 | 4;

const STEPS: { n: BookingDrawerStep; label: string; event: BookingStepName }[] = [
  { n: 1, label: "Idea", event: "idea" },
  { n: 2, label: "Body", event: "body" },
  { n: 3, label: "Date", event: "date" },
  { n: 4, label: "You", event: "contact" },
];
const stepEvent = (step: BookingDrawerStep) => STEPS[step - 1].event;

type ContactField = "name" | "email";

function contactProblem(field: ContactField, value: string): string | undefined {
  if (!value.trim()) return field === "name" ? "Please enter your name." : "Please enter your email.";
  if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return "Please check your email address.";
}

export interface BookingDrawerProps {
  open: boolean;
  onClose: () => void;
  artistName: string;
  artistSlug: string;
  pricing?: PricingTier[];
  openDates: string[];
  availabilityLoading?: boolean;
  availabilityError?: boolean;
  pinnedReference?: PortfolioItem | null;
  /** The artist's work, to start from. */
  pieces?: PortfolioItem[];
  onPinPiece?: (piece: PortfolioItem | null) => void;
  initialStep?: BookingDrawerStep;
  /** What they tapped to get here, for the funnel. */
  entryPoint?: BookingEntryPoint;
  initialPlacement?: string | null;
  initialTier?: PricingTier | null;
  initialDate?: string | null;
  initialFlexible?: boolean;
  /** Reference already made elsewhere, e.g. a "Try it on" preview. */
  initialImage?: File | null;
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
    p = `${p.replace(/\/ea/i, "")} a session`;
  }
  return p;
}

function chipClass(on: boolean): string {
  return `inline-flex min-h-11 items-center rounded-md border px-3.5 text-sm font-semibold transition-colors ${
    on ? "border-stencil bg-stencil text-white" : "border-ink/25 bg-sheet text-ink hover:border-stencil"
  }`;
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
  pricing,
  openDates,
  availabilityLoading = false,
  availabilityError = false,
  pinnedReference = null,
  pieces = [],
  onPinPiece,
  initialStep = 1,
  entryPoint = "book_button",
  initialPlacement = null,
  initialTier = null,
  initialDate = null,
  initialFlexible = false,
  initialImage = null,
  selectedDate,
  onSelectDate,
  restoreFocusRef,
  now = new Date(),
}: BookingDrawerProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<BookingDrawerStep>(initialStep);
  const [placement, setPlacement] = useState<string | null>(initialPlacement);
  const [selectedTier, setSelectedTier] = useState<PricingTier | null>(initialTier);
  const [flexible, setFlexible] = useState(initialFlexible);
  const [spot, setSpot] = useState<BodySpot | null>(null);
  const [sizeInches, setSizeInches] = useState<number | null>(null);
  const [tierPicked, setTierPicked] = useState(false);
  const [palette, setPalette] = useState<TattooBrief["palette"]>();
  const [coverUp, setCoverUp] = useState(false);
  const [firstTattoo, setFirstTattoo] = useState(false);
  const [tryingOn, setTryingOn] = useState(false);
  const [roomPath, setRoomPath] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  /** No idea of their own yet: the artist suggests one. */
  const [openIdea, setOpenIdea] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "success" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    idea?: string;
    name?: string;
    email?: string;
  }>({});
  /** What is missing on this step, said when they try to go on. */
  const [problem, setProblem] = useState<string | null>(null);

  const tiers = useMemo(
    () => pricing?.filter((t) => t.label?.trim() && t.price?.trim()) ?? [],
    [pricing]
  );

  // Reset / sync only when the drawer opens (not when parent date/tier props change mid-flow)
  const wasOpen = useRef(false);
  // Closing by accident must not cost them what they typed.
  const draft = useRef<{ piece: string | null; tier: PricingTier | null } | null>(null);
  useEffect(() => {
    if (!open) {
      if (wasOpen.current) {
        draft.current =
          submitState === "success" ? null : { piece: pinnedReference?.id ?? null, tier: initialTier };
      }
      wasOpen.current = false;
      return;
    }
    if (wasOpen.current) return;
    wasOpen.current = true;

    const kept = draft.current;
    draft.current = null;
    // A request still sending, or sent while this was closed: show how it went.
    if (kept && (submitting || submitState === "success")) return;
    if (!kept) {
      // A failure that came in while this was closed still has to be seen.
      setSubmitState("idle");
      setSubmitError(null);
    }
    setFieldErrors({});
    setProblem(null);
    setImageError(null);
    setTryingOn(false);
    if (initialFlexible) onSelectDate(null);
    else if (initialDate) onSelectDate(initialDate);
    const pinPlacement =
      PLACEMENTS.find((p) => p === pieceDisplayPlacement(pinnedReference?.placement)) ?? null;

    if (kept) {
      const samePiece = kept.piece === (pinnedReference?.id ?? null);
      if (!samePiece || initialImage) setStep(initialStep);
      if (!samePiece && !spot) setPlacement(initialPlacement ?? pinPlacement ?? placement);
      // Only a session chosen outside since last time replaces the one in here.
      if (initialTier && initialTier !== kept.tier) {
        setSelectedTier(initialTier);
        setTierPicked(samePiece);
      }
      if (initialFlexible) setFlexible(true);
      else if (initialDate) setFlexible(false);
      if (initialImage) addImages([initialImage]);
      return;
    }

    setStep(initialStep);
    setPlacement(initialPlacement ?? pinPlacement);
    setSelectedTier(initialTier);
    setFlexible(initialFlexible);
    setSpot(null);
    setSizeInches(null);
    // A session guessed from a piece still follows the size they set.
    setTierPicked(initialTier !== null && !pinnedReference);
    setPalette(undefined);
    setCoverUp(false);
    setFirstTattoo(false);
    setRoomPath(null);
    setIdea("");
    setOpenIdea(false);
    setName("");
    setEmail("");
    setPhone("");
    setInstagram("");
    setImages(initialImage ? [initialImage] : []);
    setImagePreviews((prev) => {
      prev.forEach((u) => URL.revokeObjectURL(u));
      return initialImage ? [URL.createObjectURL(initialImage)] : [];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open-edge sync only
  }, [open]);

  // Read when the drawer closes, without closing over an old render.
  const latest = useRef({ step, submitState });
  latest.current = { step, submitState };
  useEffect(() => {
    if (!open) return;
    const openedAt = Date.now();
    captureBookingEvent("booking_drawer_opened", { entry_point: entryPoint, artist_slug: artistSlug });
    return () =>
      captureBookingEvent("booking_drawer_closed", {
        last_step: stepEvent(latest.current.step),
        time_open_ms: Date.now() - openedAt,
        submitted: latest.current.submitState === "success",
        artist_slug: artistSlug,
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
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
      if (tryingOn) return; // the native dialog handles its own keys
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
  }, [open, onClose, step, tryingOn]);

  // Every step starts at its question, not wherever the last one was scrolled to.
  const shown = submitState === "success" ? "sent" : step;
  const lastShown = useRef(shown);
  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    scrollRef.current?.scrollTo?.({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [shown]);

  const pinnedTitle = pinnedReference ? pieceDisplayTitle(pinnedReference) : null;
  const todayKey = localDateKey(now);
  const openSet = useMemo(
    () => new Set(openDates.filter((d) => d >= todayKey)),
    [openDates, todayKey]
  );
  const months = useMemo(
    () => buildRollingMonths(openSet, now, 12).filter((m) => m.openCount > 0),
    [openSet, now]
  );
  const pickedDate = selectedDate && openSet.has(selectedDate) ? selectedDate : null;
  // Nothing open to pick means the artist suggests the date.
  const anyDate = flexible || (openSet.size === 0 && !availabilityLoading);

  const estimatePrice = selectedTier ? formatTierPrice(selectedTier) : null;
  const deposit = selectedTier?.deposit?.replace(/\s*deposit.*/i, "").trim() || null;

  function pickSpot(next: BodySpot) {
    setSpot(next);
    setProblem(null);
    setPlacement(zonePlacement(next.zone));
  }

  function pickPlacement(next: string) {
    setPlacement(next);
    setProblem(null);
    if (spot && zonePlacement(spot.zone) !== next) setSpot(null);
  }

  function pickSize(inches: number) {
    setSizeInches(inches);
    setProblem(null);
    // Follow the size until they choose a session themselves.
    if (!tierPicked) setSelectedTier(recommendTier(inches, tiers, placement));
  }

  function addImages(files: File[]) {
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
    if (fileInputRef.current) fileInputRef.current.value = "";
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

  function goTo(next: BookingDrawerStep) {
    setProblem(null);
    setStep(next);
  }

  function reveal(id: string) {
    const el = document.getElementById(id);
    el?.scrollIntoView?.({ block: "center" });
    el?.focus({ preventScroll: true });
  }

  // A piece, a photo or "not sure yet" is enough to start from; words are a bonus.
  const hasIdea = Boolean(idea.trim() || openIdea || pinnedReference || images.length > 0);
  /** Always something the artist can read, however little was typed. */
  function ideaToSend(): string {
    const open = `Not sure yet, open to ${artistName}'s input.`;
    if (idea.trim()) return openIdea ? `${idea.trim()}\n\n${open}` : idea.trim();
    if (openIdea) return open;
    return pinnedReference ? `Something like ${pinnedTitle ? `"${pinnedTitle}"` : "the piece I picked"}.` : "See my photos.";
  }

  function reportProblem(field: string) {
    captureBookingEvent("booking_validation_error", { step: stepEvent(step), field, artist_slug: artistSlug });
  }

  function completeStep(next: BookingDrawerStep) {
    captureBookingEvent("booking_step_completed", { step: stepEvent(step), artist_slug: artistSlug });
    goTo(next);
  }

  function goNext() {
    if (step === 1) {
      if (!hasIdea) {
        setFieldErrors({ idea: "Write a line, pick a piece, or tap “Not sure yet”." });
        reportProblem("idea");
        return reveal("drawer-idea");
      }
      completeStep(2);
    } else if (step === 2) {
      if (!placement) {
        setProblem("Tap where it goes");
        reportProblem("placement");
        return reveal("drawer-body");
      }
      if (tiers.length > 0 && !selectedTier) {
        setProblem("Set a size or pick a session");
        reportProblem("size");
        return reveal("drawer-size");
      }
      completeStep(3);
    } else if (step === 3) {
      if (!anyDate && !pickedDate) {
        reportProblem("date");
        return setProblem("Pick a day, or say you're flexible");
      }
      completeStep(4);
    }
  }

  function checkContact(field: ContactField) {
    const error = contactProblem(field, field === "name" ? name : email);
    if (error && error !== fieldErrors[field]) reportProblem(field);
    setFieldErrors((prev) => ({ ...prev, [field]: error }));
  }

  function validateContact(): boolean {
    const next: { name?: string; email?: string } = {};
    for (const field of ["name", "email"] as const) {
      const error = contactProblem(field, field === "name" ? name : email);
      if (!error) continue;
      next[field] = error;
      if (error !== fieldErrors[field]) reportProblem(field);
    }
    setFieldErrors(next);
    if (next.name) reveal("drawer-name");
    else if (next.email) reveal("drawer-email");
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || uploading) return;
    if (!hasIdea) return goTo(1);
    if (!validateContact()) return;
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
          idea: ideaToSend(),
          placement: placement || undefined,
          sessionTier,
          budget: sessionTier,
          preferredDate: anyDate ? null : pickedDate,
          flexibleDates: anyDate,
          artistSlug,
          message: instagram.trim() ? `Instagram: @${instagram.trim().replace(/^@+/, "")}` : "",
          pinnedReference: pinnedReference
            ? {
                title: pieceDisplayTitle(pinnedReference) || pinnedReference.id,
                imageUrl: pinnedReference.imageUrl,
              }
            : undefined,
          referenceUrls,
          brief: {
            ...(spot ?? {}),
            ...(sizeInches ? { sizeInches } : {}),
            ...(palette ? { palette } : {}),
            ...(coverUp ? { coverUp } : {}),
            ...(firstTattoo ? { firstTattoo } : {}),
          },
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Failed to send request");
      }
      const result = (await res.json().catch(() => null)) as { roomPath?: string } | null;
      setRoomPath(result?.roomPath ?? null);
      // Zero-PII conversion event — artist slug only (no client email/name/phone/notes).
      captureBookingEvent("booking_step_completed", { step: "contact", artist_slug: artistSlug });
      captureBookingEvent("booking_request_submitted", {
        entry_point: entryPoint,
        is_flexible_date: anyDate,
        artist_slug: artistSlug,
      });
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

  const sent = submitState === "success";
  const busy = submitting || uploading;
  const facts = {
    idea: hasIdea ? ideaToSend() : "",
    where: spot ? zoneLabel(spot.zone, spot.view) : placement,
    size: sizeInches ? `${sizeInches} in` : null,
    session: selectedTier?.label ?? null,
    date: anyDate ? "Flexible" : pickedDate ? formatNextOpenDate(pickedDate) : null,
    price: estimatePrice,
  };
  const heading = sent
    ? `${artistName}'s got it`
    : step === 1
      ? "What are you getting?"
      : step === 2
        ? "Where and how big?"
        : step === 3
          ? "When?"
          : "Who's asking?";
  // What they have chosen so far, so nothing they tapped looks lost.
  const chosen = [
    pinnedReference ? pinnedTitle || "Your piece" : null,
    facts.where,
    selectedTier?.label,
    flexible ? "Flexible date" : facts.date,
  ].filter(Boolean);
  const summary = [
    artistName,
    pinnedTitle ?? (idea.trim() ? `“${idea.trim().slice(0, 60)}${idea.trim().length > 60 ? "…" : ""}”` : openIdea ? "Open to ideas" : "Your photos"),
    facts.where,
    facts.size,
    facts.date === "Flexible" ? "Flexible date" : facts.date,
    estimatePrice ? `about ${estimatePrice}` : null,
  ].filter(Boolean);
  const ticket = <BookingTicket artistName={artistName} facts={facts} />;

  return (
    <div className="fixed inset-0 z-[70] bg-paper" role="presentation">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="booking-drawer"
        className={`flex h-[100dvh] ${sent ? "bg-sun" : "bg-paper"}`}
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto flex w-full max-w-[760px] shrink-0 items-center gap-3 px-4 pt-3 sm:px-8 sm:pt-6">
            {step > 1 && !sent && (
              <button
                type="button"
                aria-label="Back"
                onClick={() => goTo((step - 1) as BookingDrawerStep)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center bg-sheet text-ink hover:bg-ink hover:text-white"
              >
                <IconBack />
              </button>
            )}
            {sent ? (
              <span className="flex-1" />
            ) : (
              <nav aria-label="Booking steps" className="grid flex-1 grid-cols-4 gap-1.5">
                {STEPS.map(({ n, label }) => (
                  <button
                    key={n}
                    type="button"
                    disabled={n >= step}
                    aria-current={n === step ? "step" : undefined}
                    aria-label={n < step ? `Back to ${label}` : `Step ${n} of 4: ${label}`}
                    onClick={() => goTo(n)}
                    className="flex min-h-11 flex-col justify-center gap-1 text-left disabled:cursor-default"
                  >
                    <span className={`h-1.5 ${n <= step ? "bg-ink" : "bg-ink/20"}`} />
                    <span className={`text-xs ${n === step ? "font-bold text-ink" : "font-medium text-graphite"}`}>{label}</span>
                  </button>
                ))}
              </nav>
            )}
            <button
              ref={closeRef}
              type="button"
              aria-label="Close booking"
              onClick={onClose}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center bg-sheet text-ink hover:bg-ink hover:text-white"
            >
              <IconClose />
            </button>
          </div>

          {!sent && step < 4 && chosen.length > 0 && (
            <div className="mx-auto w-full max-w-[760px] shrink-0 px-4 pt-2 sm:px-8">
              <p data-testid="booking-choices" className="bg-sun px-3 py-2 text-[15px] font-semibold leading-snug">
                <span className="sr-only">You picked: </span>
                {chosen.join(" · ")}
              </p>
            </div>
          )}

          <div ref={scrollRef} data-testid="booking-scroll" className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-5 sm:px-8 sm:pt-8">
              <h2
                id={titleId}
                ref={headingRef}
                tabIndex={-1}
                className="mb-6 font-display text-[clamp(3.9rem,9vw,7rem)] leading-[0.88] text-ink outline-none [text-wrap:balance]"
              >
                {heading}
              </h2>

              {sent && (
                <div data-testid="booking-confirmation" className="flex max-w-[520px] flex-col gap-6">
                  <p className="text-lg font-medium leading-snug">
                    You&apos;ll get a price and a date at <strong className="ph-mask break-words">{email.trim()}</strong>. Nothing to
                    pay today.
                  </p>
                  {roomPath && (
                    <div>
                      <a href={roomPath} className="btn min-h-[60px] w-full bg-ink text-lg text-white hover:bg-stencil-deep">
                        Open your request page
                      </a>
                      <p className="mt-2 text-sm font-medium">Save it. The offer, messages and booking all live there.</p>
                    </div>
                  )}
                  {ticket}
                  <button type="button" onClick={onClose} className="btn btn-line w-full">
                    Back to {artistName}&apos;s page
                  </button>
                </div>
              )}

              {!sent && step === 1 && (
                <div className="flex flex-col gap-8" data-testid="booking-step-1">
                  {pinnedReference ? (
                    <div data-testid="pinned-reference-pill" className="flex items-end gap-4 border-b-2 border-ink">
                      <PieceArt piece={pinnedReference} className="h-[150px] w-[104px] shrink-0 lg:h-[190px] lg:w-[130px]" />
                      <div className="min-w-0 flex-1 pb-3">
                        <p className="text-sm font-medium text-graphite">Starting from</p>
                        <p className="text-xl font-bold leading-tight text-ink">{pinnedTitle || "Portfolio piece"}</p>
                        <button
                          type="button"
                          onClick={() => onPinPiece?.(null)}
                          className="-ml-1 inline-flex min-h-11 items-center px-1 text-sm font-semibold underline underline-offset-4"
                        >
                          {pieces.length > 1 ? "Pick another" : "Remove"}
                        </button>
                      </div>
                    </div>
                  ) : pieces.length > 0 ? (
                    <div>
                      <h3 className="mb-2.5 text-lg font-bold">Start from a piece you like</h3>
                      <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:px-8">
                        {pieces.map((piece) => {
                          const src = safeImageSrc(piece.imageUrl);
                          if (!src) return null;
                          return (
                            <li key={piece.id} className="shrink-0">
                              <button
                                type="button"
                                aria-label={`Start from ${pieceDisplayTitle(piece) || "this piece"}`}
                                onClick={() => {
                                  onPinPiece?.(piece);
                                  if (!spot && !placement) {
                                    setPlacement(PLACEMENTS.find((p) => p === pieceDisplayPlacement(piece.placement)) ?? null);
                                  }
                                }}
                                className="relative block h-[132px] w-[100px] overflow-hidden bg-sheet outline-offset-2 hover:outline hover:outline-4 hover:outline-ink"
                              >
                                <Image src={src} alt="" fill sizes="100px" className="object-cover" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}

                  <div>
                    <label htmlFor="drawer-idea" className="mb-2.5 block text-lg font-bold">
                      Your idea{pinnedReference && <span className="font-medium text-graphite"> if you want to add to it</span>}
                    </label>
                    <textarea
                      id="drawer-idea"
                      rows={3}
                      value={idea}
                      aria-invalid={Boolean(fieldErrors.idea)}
                      aria-describedby={fieldErrors.idea ? "drawer-idea-error" : undefined}
                      onChange={(e) => {
                        setIdea(e.target.value);
                        if (fieldErrors.idea) setFieldErrors({});
                      }}
                      placeholder={
                        pinnedReference
                          ? "What would you keep, and what would you change?"
                          : "A koi up the forearm, heavy black, room for a name"
                      }
                      className="resize-none !text-lg"
                    />
                    {fieldErrors.idea && (
                      <p id="drawer-idea-error" className="mt-2 inline-block bg-ink px-2.5 py-1 font-semibold text-white" role="alert">
                        {fieldErrors.idea}
                      </p>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={openIdea}
                      onClick={() => {
                        setOpenIdea(!openIdea);
                        setFieldErrors({});
                      }}
                      className={`mt-3 flex min-h-[60px] w-full items-center justify-between gap-4 px-4 py-2.5 text-left font-bold ${openIdea ? "bg-sun" : "bg-sheet hover:bg-sun/40"}`}
                    >
                      Not sure yet, open to {artistName}&apos;s input
                      <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 border-ink ${openIdea ? "bg-ink text-white" : ""}`}>
                        {openIdea ? "✓" : ""}
                      </span>
                    </button>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(["black-grey", "color"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={palette === p}
                          onClick={() => setPalette(palette === p ? undefined : p)}
                          className={chipClass(palette === p)}
                        >
                          {p === "color" ? "Color" : "Black & grey"}
                        </button>
                      ))}
                      <button type="button" aria-pressed={coverUp} onClick={() => setCoverUp((v) => !v)} className={chipClass(coverUp)}>
                        It&apos;s a cover-up
                      </button>
                      <button type="button" aria-pressed={firstTattoo} onClick={() => setFirstTattoo((v) => !v)} className={chipClass(firstTattoo)}>
                        My first tattoo
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2.5 text-lg font-bold">
                      Photos <span className="font-medium text-graphite">if you have them, up to {MAX_IMAGES}</span>
                    </h3>
                    {imagePreviews.length > 0 && (
                      <div className="mb-2.5 flex flex-wrap gap-2.5">
                        {imagePreviews.map((src, i) => {
                          const previewSrc = safeImageSrc(src);
                          if (!previewSrc || !previewSrc.startsWith("blob:")) return null;
                          return (
                            <div key={previewSrc} className="relative h-28 w-28 overflow-hidden bg-sheet">
                              <Image src={previewSrc} alt={`Upload ${i + 1}`} fill sizes="112px" unoptimized className="object-cover" />
                              <button
                                type="button"
                                aria-label={`Remove image ${i + 1}`}
                                onClick={() => removeImage(i)}
                                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center bg-ink text-lg text-white"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {images.length < MAX_IMAGES && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="btn min-h-[64px] cursor-pointer bg-sheet px-3 text-center focus-within:outline focus-within:outline-2 focus-within:outline-ink hover:bg-ink hover:text-white">
                          Add photos
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            className="sr-only"
                            onChange={(e) => addImages(Array.from(e.target.files ?? []))}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setTryingOn(true)}
                          className="btn min-h-[64px] bg-sheet px-3 text-center hover:bg-ink hover:text-white"
                        >
                          Try it on my body
                        </button>
                      </div>
                    )}
                    {imageError && (
                      <p className="mt-2 font-semibold text-alarm" role="alert">
                        {imageError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {!sent && step === 2 && (
                <div className="flex flex-col gap-8" data-testid="booking-step-2">
                  <div id="drawer-body" tabIndex={-1} className="outline-none">
                    <BodyMap value={spot} onChange={pickSpot} />
                    <PlacementSearch
                      common={PLACEMENTS}
                      placement={placement}
                      spot={spot}
                      onArea={pickPlacement}
                      onSpot={pickSpot}
                      chipClass={chipClass}
                    />
                  </div>

                  <div id="drawer-size" tabIndex={-1} className="outline-none">
                    <SizeRuler value={sizeInches} onChange={pickSize} />
                  </div>

                  <div>
                    <h3 className="text-lg font-bold">
                      {sizeInches && !tierPicked && selectedTier
                        ? `${sizeInches} in is usually a ${selectedTier.label.toLowerCase()}`
                        : "Session"}
                    </h3>
                    {tiers.length === 0 ? (
                      <p role="status" className="mt-1 text-graphite">
                        {artistName} hasn&apos;t listed prices. You&apos;ll get a quote with your offer.
                      </p>
                    ) : (
                      <>
                        <p className="mb-2.5 text-graphite">A best guess is fine. {artistName} sets the final price.</p>
                        <div className="flex flex-col gap-1.5">
                          {tiers.map((tier) => {
                            const on = selectedTier?.label === tier.label;
                            return (
                              <button
                                key={tier.label}
                                type="button"
                                aria-pressed={on}
                                onClick={() => {
                                  setSelectedTier(tier);
                                  setTierPicked(true);
                                  setProblem(null);
                                }}
                                className={`flex min-h-[64px] items-center justify-between gap-4 px-4 py-2.5 text-left ${
                                  on ? "bg-sun" : "bg-sheet hover:bg-sun/40"
                                }`}
                              >
                                <span>
                                  <span className="block text-lg font-bold leading-tight">{tier.label}</span>
                                  {tier.hours && <span className="block text-sm text-graphite">{tier.hours}</span>}
                                </span>
                                <span className="text-right font-bold">{formatTierPrice(tier)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {!sent && step === 3 && (
                <div className="flex flex-col gap-7" data-testid="booking-step-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={anyDate}
                    aria-label="I'm flexible on dates"
                    onClick={() => {
                      // No day stays picked behind this, on the page or here.
                      if (!flexible) onSelectDate(null);
                      setFlexible(!flexible);
                      setProblem(null);
                    }}
                    className={`flex min-h-[72px] items-center justify-between gap-4 px-4 py-3 text-left ${anyDate ? "bg-sun" : "bg-sheet hover:bg-sun/40"}`}
                  >
                    <span>
                      <span className="block text-lg font-bold leading-tight">I&apos;m flexible</span>
                      <span className="block text-sm text-graphite">{artistName} picks a day and you say yes or no</span>
                    </span>
                    <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 border-ink ${anyDate ? "bg-ink text-white" : ""}`}>
                      {anyDate ? "✓" : ""}
                    </span>
                  </button>

                  {availabilityLoading && months.length === 0 ? (
                    <p role="status">Checking {artistName}&apos;s open days…</p>
                  ) : months.length === 0 ? (
                    <p role="status">
                      {availabilityError ? "We couldn't load the open days" : "No open days listed right now"}, so {artistName} will
                      suggest one.
                    </p>
                  ) : (
                    <>
                      {availabilityError && (
                        <p role="status" className="font-semibold">
                          We couldn&apos;t check for changes just now, so these days may have moved.
                        </p>
                      )}
                      {months.map((m) => (
                        <div key={m.key}>
                          <h3 className="mb-2.5 text-lg font-bold">
                            {new Date(m.year, m.month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                          </h3>
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {m.openDates.map((d) => {
                              const day = new Date(`${d}T12:00:00`);
                              const on = !anyDate && pickedDate === d;
                              return (
                                <button
                                  key={d}
                                  type="button"
                                  aria-label={formatNextOpenDate(d)}
                                  aria-pressed={on}
                                  onClick={() => {
                                    setFlexible(false);
                                    setProblem(null);
                                    onSelectDate(d);
                                  }}
                                  className={`flex min-h-[104px] flex-col items-center justify-center ${on ? "bg-sun" : "bg-sheet hover:bg-sun/40"}`}
                                >
                                  <span className="text-sm font-semibold">
                                    {day.toLocaleDateString("en-US", { weekday: "short" })}
                                  </span>
                                  <span className="font-display text-[60px] leading-[0.92]">{day.getDate()}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  <p className="text-graphite">Asking for a day doesn&apos;t lock it. {artistName} confirms first.</p>
                </div>
              )}

              {!sent && step === 4 && (
                <form
                  id="booking-drawer-form"
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex max-w-[520px] flex-col gap-5"
                  data-testid="booking-step-4"
                >
                  <p data-testid="booking-summary" className="ph-mask bg-sun px-4 py-3 text-lg font-semibold leading-snug">
                    {summary.join(" · ")}
                  </p>
                  <p className="text-lg font-medium leading-snug">
                    No account needed. Nothing to pay today — the artist reviews your request first.
                  </p>
                  {(
                    [
                      ["name", "Your name", "text", "name", name, setName],
                      ["email", "Email", "email", "email", email, setEmail],
                      ["phone", "Phone (optional)", "tel", "tel", phone, setPhone],
                      ["instagram", "Instagram (optional)", "text", "off", instagram, setInstagram],
                    ] as const
                  ).map(([key, label, type, autoComplete, value, set]) => {
                    const needed = key === "name" || key === "email";
                    const error = needed ? fieldErrors[key] : undefined;
                    return (
                      <div key={key}>
                        <label htmlFor={`drawer-${key}`} className="mb-2 block text-lg font-bold">
                          {label}
                        </label>
                        <input
                          id={`drawer-${key}`}
                          type={type}
                          autoComplete={autoComplete}
                          required={needed}
                          onBlur={needed ? () => checkContact(key) : undefined}
                          value={value}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? `drawer-${key}-error` : undefined}
                          onChange={(e) => {
                            set(e.target.value);
                            if (error) setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
                          }}
                          className="min-h-[56px] !text-lg"
                        />
                        {error && (
                          <p id={`drawer-${key}-error`} className="mt-2 inline-block bg-ink px-2.5 py-1 font-semibold text-white" role="alert">
                            {error}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  {submitError && (
                    <p className="bg-ink p-3 font-semibold text-white" role="alert">
                      {submitError}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>

          {!sent && (
            <div className="shrink-0 bg-sheet" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
              <div className="mx-auto flex w-full max-w-[760px] items-center justify-between gap-4 px-4 py-3 sm:px-8">
                <div className="min-w-0" aria-live="polite">
                  {problem ? (
                    <p className="font-bold leading-tight" role="alert">
                      {problem}
                    </p>
                  ) : step > 1 && estimatePrice ? (
                    <>
                      <p className="text-lg font-bold leading-tight">{estimatePrice}</p>
                      <p className="text-sm text-graphite">{deposit ? `${deposit} deposit, after you accept` : "Pay nothing today"}</p>
                    </>
                  ) : (
                    <p className="text-sm font-medium leading-snug text-graphite">No account. Nothing to pay today.</p>
                  )}
                </div>
                {step < 4 ? (
                  <button key="next" type="button" onClick={goNext} className="btn btn-primary min-h-[56px] shrink-0 px-9 text-lg">
                    Next
                  </button>
                ) : (
                  <button
                    key="send"
                    type="submit"
                    form="booking-drawer-form"
                    disabled={busy}
                    className="btn btn-primary min-h-[56px] shrink-0 px-6 text-lg"
                  >
                    {busy ? "Sending…" : `Send to ${artistName}`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {!sent && (
          <aside aria-label="Your request so far" className="relative hidden w-[38%] max-w-[560px] shrink-0 flex-col overflow-hidden bg-sun lg:flex">
            <div className="relative z-10 p-8">{ticket}</div>
            {pinnedReference && (
              <div className="relative min-h-0 flex-1">
                <PieceArt piece={pinnedReference} className="absolute inset-x-0 top-0 mx-auto h-[130%] w-full px-8" />
              </div>
            )}
          </aside>
        )}
      </div>
      {tryingOn && (
        <TryItOn
          art={pinnedReference ? [{ label: pinnedTitle || "Pinned piece", src: pinnedReference.imageUrl }] : []}
          onClose={() => setTryingOn(false)}
          onUse={(file) => {
            addImages([file]);
            setTryingOn(false);
          }}
        />
      )}
    </div>
  );
}
