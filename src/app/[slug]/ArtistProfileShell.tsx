"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ArtistProfile, PortfolioItem, PricingTier } from "@/lib/mock-artists";
import { formatCityDisplay } from "@/lib/format-city";
import { booksOpenPill, formatNextOpenDate, matchPieceTier } from "@/lib/piece-caption";
import { localDateKey, upcomingDateKeys } from "./UpcomingDates";
import { PaymentGrid } from "./PaymentGrid";
import { PortfolioGallery } from "./PortfolioGallery";
import { PieceSheet } from "./PieceSheet";
import { MultiMonthCalendar } from "./MultiMonthCalendar";
import { PricingDeposits } from "./PricingDeposits";
import { useLiveAvailability } from "./useLiveAvailability";
import {
  captureArtistProfileViewed,
  captureBookingRequestStarted,
} from "@/lib/posthog";
import { BookingDrawer, type BookingDrawerStep } from "./BookingDrawer";

type ProfileTab = "work" | "calendar" | "about";

interface BookingOpenState {
  step: BookingDrawerStep;
  flexible?: boolean;
}

function ShareButton({ artistName }: { artistName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: `${artistName} on inkbook`, url });
        return;
      }
    } catch {
      // fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={`Share ${artistName}'s profile`}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#756F66] bg-[#1B1B1F] text-bone"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
        <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="16 6 12 2 8 6" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="12" y1="2" x2="12" y2="15" strokeLinecap="round" />
      </svg>
      {copied && (
        <span className="absolute -bottom-8 right-0 rounded-full bg-elevated px-2 py-1 text-[11px] font-semibold text-bone shadow-lg">
          Copied
        </span>
      )}
    </button>
  );
}

function HeroMonogram({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "A";
  return (
    <div
      className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#1B1B1F] to-canvas"
      aria-hidden
    >
      <span className="font-serif text-7xl text-bone/80">{initial}</span>
    </div>
  );
}

export function ArtistProfileShell({ artist }: { artist: ArtistProfile }) {
  const [tab, setTab] = useState<ProfileTab>("work");
  const [sheetIndex, setSheetIndex] = useState<number | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [pinnedReference, setPinnedReference] = useState<PortfolioItem | null>(null);
  const [preferredBudget, setPreferredBudget] = useState<string>("");
  const [selectedTier, setSelectedTier] = useState<PricingTier | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState<BookingOpenState | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const bookTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Live /admin bookings sync — mock availableDates only as pure-offline fallback
  const {
    openDates,
    syncedLive,
    loading: availabilityLoading,
    error: availabilityError,
  } = useLiveAvailability(artist.slug, artist.availableDates);

  useEffect(() => {
    captureArtistProfileViewed({ slug: artist.slug, id: artist.id });
  }, [artist.slug, artist.id]);

  const today = localDateKey(new Date());
  const upcoming = useMemo(() => upcomingDateKeys(openDates, today), [openDates, today]);
  const nextOpen = upcoming[0] ?? null;
  const pill = booksOpenPill(upcoming);
  const openCountLabel =
    upcoming.length > 0
      ? `${upcoming.length} open date${upcoming.length === 1 ? "" : "s"}`
      : null;
  const city = formatCityDisplay(artist.location);
  const styleLine = artist.styles.slice(0, 2).join(" & ");
  const subtitle = [city, styleLine].filter(Boolean).join(" · ");
  const featured = artist.portfolio[0];
  const sheetOpen = sheetIndex !== null && artist.portfolio.length > 0;
  const showHero = tab === "work";

  const openBooking = useCallback(
    (opts?: { step?: BookingDrawerStep; flexible?: boolean }) => {
      bookTriggerRef.current =
        (document.activeElement as HTMLButtonElement | null) ?? bookTriggerRef.current;
      captureBookingRequestStarted({ slug: artist.slug, id: artist.id });
      setBookingOpen({
        step: opts?.step ?? 1,
        flexible: opts?.flexible ?? false,
      });
    },
    [artist.slug, artist.id]
  );

  const goToBooking = useCallback(() => {
    openBooking({ step: 1 });
  }, [openBooking]);

  const selectDate = useCallback((date: string) => {
    setSelectedDate(date);
    setTab("calendar");
  }, []);

  const requestSelectedDate = useCallback(() => {
    openBooking({ step: 1, flexible: false });
  }, [openBooking]);

  const requestFlexible = useCallback(() => {
    openBooking({ step: 1, flexible: true });
  }, [openBooking]);

  function toggleSave(id: string) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSavePersist(id: string) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function bookSimilar(item: PortfolioItem) {
    setPinnedReference(item);
    toggleSavePersist(item.id);
    const tier = matchPieceTier(item, artist.pricing);
    if (tier) {
      setSelectedTier(tier);
      setPreferredBudget(`${tier.label} · ${tier.price}`);
    }
    setSheetIndex(null);
    openBooking({ step: 1 });
  }

  function selectTier(tier: PricingTier) {
    setSelectedTier(tier);
    setPreferredBudget(`${tier.label} · ${tier.price}`);
    openBooking({ step: 1 });
  }

  // Clear selection if the date disappears from live availability
  useEffect(() => {
    if (selectedDate && upcoming.length > 0 && !upcoming.includes(selectedDate)) {
      // Keep preferred date even if not in open set (user may request flexible)
    }
  }, [selectedDate, upcoming]);

  return (
    <main id="top" className="artist-storefront min-h-screen bg-canvas text-bone">
      <div className="mx-auto w-full max-w-[720px] md:max-w-4xl">
        <header
          data-testid="profile-topbar"
          className="relative z-10 flex h-[54px] items-center justify-between border-b border-bone/10 px-4"
        >
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 items-center font-serif text-xl font-medium tracking-tight text-bone"
            aria-label="inkbook"
          >
            ink<span className="text-champagne">book</span>
          </Link>
          <ShareButton artistName={artist.name} />
        </header>

        {showHero ? (
          <section className="relative md:grid md:grid-cols-[360px_minmax(0,1fr)] md:items-center md:gap-10 md:px-4 md:py-8">
            <div
              data-testid="profile-hero-frame"
              className="relative aspect-[4/5] w-full overflow-hidden bg-canvas sm:aspect-[4/4.4] md:aspect-[4/5] md:w-[360px] md:max-h-[450px] md:rounded-sm"
            >
              {featured ? (
                <Image
                  src={featured.imageUrl}
                  alt={`Tattoo work by ${artist.name}`}
                  fill
                  priority
                  sizes="(max-width: 767px) 100vw, 360px"
                  className="object-cover object-[center_22%]"
                />
              ) : (
                <HeroMonogram name={artist.name} />
              )}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-canvas/10 via-canvas/5 to-canvas md:hidden"
                aria-hidden
              />
            </div>
            <div className="absolute inset-x-4 bottom-4 md:static md:inset-auto">
              {pill && (
                <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-champagne/55 bg-canvas/90 px-3 py-1.5 text-xs font-semibold text-bone">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ADE80]" aria-hidden />
                  {pill}
                </div>
              )}
              <h1 className="font-serif text-[clamp(2.4rem,8vw,3.4rem)] font-medium leading-[1.02] tracking-tight text-bone">
                {artist.name}
              </h1>
              {subtitle && <p className="mt-1 text-[13.5px] font-medium text-[#D9D4CB]">{subtitle}</p>}
              {artist.bio && (
                <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-stone md:block">
                  {artist.bio}
                </p>
              )}
            </div>
          </section>
        ) : (
          <div
            data-testid="profile-mini-header"
            className="flex items-center justify-between gap-3 bg-canvas px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-[1.5px] border-champagne bg-[#1B1B1F]">
                {featured ? (
                  <Image
                    src={featured.imageUrl}
                    alt=""
                    fill
                    sizes="44px"
                    className="object-cover object-[center_20%]"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-serif text-lg text-bone">
                    {artist.name.trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-serif text-xl font-medium leading-tight text-bone">
                  {artist.name}
                </p>
                {subtitle && <p className="truncate text-xs text-stone">{subtitle}</p>}
              </div>
            </div>
            {openCountLabel && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-champagne/45 bg-elevated px-2.5 py-1.5 text-[11px] font-semibold text-bone">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" aria-hidden />
                {openCountLabel}
              </span>
            )}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Profile sections"
          className="grid grid-cols-[1fr_1.35fr_0.85fr] border-b border-bone/10 px-3"
        >
          {(
            [
              { id: "work", label: `Work (${artist.portfolio.length})` },
              { id: "calendar", label: "Calendar & Pricing" },
              { id: "about", label: "About" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`relative flex min-h-12 items-center justify-center whitespace-nowrap px-1 text-[13px] font-semibold ${
                tab === t.id ? "text-bone" : "text-stone"
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-t-sm bg-champagne" aria-hidden />
              )}
            </button>
          ))}
        </div>

        {/* Generous bottom padding so content clears the floating dock */}
        <div className="px-4 pb-32 pt-4">
          <div
            role="tabpanel"
            id="panel-work"
            aria-labelledby="tab-work"
            hidden={tab !== "work"}
          >
            <PortfolioGallery
              items={artist.portfolio}
              onInspect={(index, opener) => {
                openerRef.current = opener;
                setSheetIndex(index);
              }}
            />
          </div>

          <div
            role="tabpanel"
            id="panel-calendar"
            aria-labelledby="tab-calendar"
            hidden={tab !== "calendar"}
            className="flex flex-col gap-4"
          >
            <MultiMonthCalendar
              artistName={artist.name}
              location={artist.location}
              openDates={openDates}
              selectedDate={selectedDate}
              onSelectDate={selectDate}
              onRequestFlexible={requestFlexible}
              syncedLive={syncedLive}
              loading={availabilityLoading}
              error={availabilityError}
            />

            <PricingDeposits
              artistName={artist.name}
              pricing={artist.pricing}
              selectedTierLabel={
                preferredBudget ? preferredBudget.split(" · ")[0] : null
              }
              onSelectTier={selectTier}
            />
          </div>

          <div
            role="tabpanel"
            id="panel-about"
            aria-labelledby="tab-about"
            hidden={tab !== "about"}
          >
            <section id="about" className="space-y-5">
              <h2 className="font-serif text-3xl text-bone">Meet {artist.name}</h2>
              {artist.bio && <p className="text-base leading-relaxed text-[#D2C9B9]">{artist.bio}</p>}
              {city && <p className="text-sm text-champagne">{city}</p>}
              {artist.styles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {artist.styles.map((style) => (
                    <span
                      key={style}
                      className="rounded-full border border-bone/15 px-3 py-2 text-xs text-stone"
                    >
                      {style}
                    </span>
                  ))}
                </div>
              )}
              {artist.instagram && (
                <a
                  href={artist.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-sm text-champagne hover:text-champagne-hover"
                >
                  Instagram ↗
                </a>
              )}
              {artist.slug === "miguel" && <PaymentGrid />}
            </section>
          </div>
        </div>
      </div>

      <div
        className="artist-dock fixed inset-x-0 bottom-0 z-40 border-t border-champagne/25 bg-[rgba(12,12,14,0.96)] px-4 pt-3 backdrop-blur-md"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-3 md:max-w-4xl">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-stone">
              {selectedDate ? "Selected" : "Next open"}
            </p>
            <p className="truncate text-sm font-semibold text-bone">
              {selectedDate
                ? `${formatNextOpenDate(selectedDate)} selected`
                : nextOpen
                  ? formatNextOpenDate(nextOpen)
                  : "Request a date"}
            </p>
          </div>
          <button
            ref={bookTriggerRef}
            type="button"
            onClick={selectedDate ? requestSelectedDate : goToBooking}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-champagne px-5 text-sm font-bold text-canvas"
          >
            {selectedDate ? (
              <>
                Continue to Scope &amp; Estimate <span aria-hidden>→</span>
              </>
            ) : (
              `Book with ${artist.name}`
            )}
          </button>
        </div>
      </div>

      <PieceSheet
        items={artist.portfolio}
        index={sheetIndex ?? 0}
        open={sheetOpen}
        onClose={() => setSheetIndex(null)}
        onIndexChange={setSheetIndex}
        artistName={artist.name}
        location={artist.location}
        pricing={artist.pricing}
        savedIds={savedIds}
        onToggleSave={toggleSave}
        onBookSimilar={bookSimilar}
        restoreFocusRef={openerRef}
      />

      <BookingDrawer
        open={bookingOpen !== null}
        onClose={() => setBookingOpen(null)}
        artistName={artist.name}
        artistSlug={artist.slug}
        location={artist.location}
        pricing={artist.pricing}
        openDates={openDates}
        syncedLive={syncedLive}
        availabilityLoading={availabilityLoading}
        availabilityError={availabilityError}
        pinnedReference={pinnedReference}
        onClearPinned={() => {
          setPinnedReference(null);
          setPreferredBudget("");
          setSelectedTier(null);
        }}
        onChangePinned={() => {
          setBookingOpen(null);
          setTab("work");
        }}
        initialStep={1}
        initialFlexible={bookingOpen?.flexible ?? false}
        initialTier={selectedTier}
        initialDate={selectedDate}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        restoreFocusRef={bookTriggerRef}
      />

      <footer className="border-t border-bone/10 px-4 py-8 pb-32">
        <div className="mx-auto flex max-w-[720px] flex-col gap-4 md:max-w-4xl md:flex-row md:items-center md:justify-between">
          <div>
            <span className="text-lg font-semibold text-bone">{artist.name}</span>
            <Link
              href="/tattoo-booking-software"
              className="mt-2 inline-flex min-h-11 items-center text-sm text-stone hover:text-champagne transition-colors"
            >
              Tattoo artist? Claim your free ink-book.com link →
            </Link>
            <p className="mt-1 text-xs text-stone">
              © 2026 {artist.name}
              {city ? ` · ${city}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={goToBooking}
            className="inline-flex min-h-11 items-center text-xs text-stone hover:text-bone"
          >
            Book a Consultation
          </button>
        </div>
      </footer>
    </main>
  );
}
