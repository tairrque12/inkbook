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
import { instagramHandle } from "@/lib/homepage-availability";
import { readyStencil } from "@/lib/stencil";
import { Wordmark } from "../SiteChrome";
import { SleeveLineup, lineupOf } from "../SleeveLineup";
import { StencilReveal } from "../StencilReveal";
import { TryItOn } from "../TryItOn";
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
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-md border border-ink/25 bg-sheet text-ink hover:border-stencil hover:text-stencil"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
        <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="16 6 12 2 8 6" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="12" y1="2" x2="12" y2="15" strokeLinecap="round" />
      </svg>
      {copied && (
        <span className="absolute -bottom-8 right-0 rounded-full bg-sheet px-2 py-1 text-xs font-semibold text-ink shadow-lg">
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
      className="flex h-full w-full items-center justify-center bg-sheet"
      aria-hidden
    >
      <span className="font-display text-[12rem] font-semibold leading-none text-stencil">{initial}</span>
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
  const [tryOn, setTryOn] = useState<PortfolioItem | null>(null);
  const [preview, setPreview] = useState<File | null>(null);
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
  const instagram = instagramHandle(artist.instagram);
  const sleeves = lineupOf(artist.portfolio);
  const city = formatCityDisplay(artist.location);
  const styleLine = artist.styles.slice(0, 3).join(", ");
  const subtitle = [city, styleLine].filter(Boolean).join(" · ");
  const featured = artist.portfolio.find((item) => item.featured) ?? artist.portfolio[0];
  const featuredStencil = featured ? readyStencil(featured.imageUrl) : null;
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

  function bookSimilar(item: PortfolioItem, image: File | null = null) {
    setPreview(image);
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

  return (
    <main id="top" className="artist-storefront min-h-screen bg-paper text-ink">
      <header
        data-testid="profile-topbar"
        className="border-b-2 border-ink"
      >
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-4 sm:px-8">
          <Wordmark />
          <ShareButton artistName={artist.name} />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1320px] sm:px-4">
        {showHero && sleeves.length > 2 ? (
          <section>
            <div className="px-4 pt-6 lg:pt-9">
              <h1 className="-ml-[0.05em] font-display text-[clamp(3rem,20.5vw,17.5rem)] leading-[0.8]">{artist.name}</h1>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 lg:mt-10">
                <div>
                  {subtitle && <p className="text-[17px] font-semibold">{subtitle}</p>}
                  {artist.bio && (
                    <p className="mt-2 hidden max-w-[52ch] text-[17px] leading-relaxed text-graphite lg:block">{artist.bio}</p>
                  )}
                </div>
                {pill && (
                  <p className="inline-flex items-center gap-2 text-[15px] font-bold text-open">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-open" aria-hidden />
                    {pill}
                  </p>
                )}
              </div>
            </div>
            <div data-testid="profile-hero-frame">
              <SleeveLineup
                sleeves={sleeves}
                onPick={(index, opener) => {
                  openerRef.current = opener;
                  setSheetIndex(index);
                }}
              />
            </div>
          </section>
        ) : showHero ? (
          <section className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-14 lg:px-4 lg:pt-10">
            <div className="px-4 pb-6 pt-7 lg:flex lg:flex-col lg:justify-center lg:px-0 lg:py-0">
              <h1 className="font-display text-[clamp(3.4rem,17vw,16rem)] font-semibold leading-[0.8] text-ink">
                {artist.name}
              </h1>
              {subtitle && <p className="mt-9 text-[17px] text-ink">{subtitle}</p>}
              {artist.bio && (
                <p className="mt-4 hidden max-w-[52ch] text-[17px] leading-relaxed text-graphite lg:block">
                  {artist.bio}
                </p>
              )}
              {pill && (
                <p className="mt-4 inline-flex items-center gap-2 text-[15px] font-semibold text-open">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-open" aria-hidden />
                  {pill}
                </p>
              )}
              {upcoming.length > 0 && (
                <ul className="mt-6 hidden flex-wrap gap-2 lg:flex" aria-label="Next open dates">
                  {upcoming.slice(0, 5).map((date) => (
                    <li key={date}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(date);
                          openBooking({ step: 1 });
                        }}
                        className="btn btn-line"
                      >
                        {formatNextOpenDate(date)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div
              data-testid="profile-hero-frame"
              className="relative aspect-[4/5] w-full overflow-hidden bg-sheet sm:rounded-md lg:max-h-[calc(100dvh-250px)] lg:min-h-[420px]"
            >
              {featured && featuredStencil ? (
                <StencilReveal
                  photo={featured.imageUrl}
                  stencil={featuredStencil}
                  alt={`Tattoo work by ${artist.name}`}
                  priority
                  sizes="(max-width: 1023px) 100vw, 460px"
                  position="55% 45%"
                  className="absolute inset-0"
                />
              ) : featured ? (
                <Image
                  src={featured.imageUrl}
                  alt={`Tattoo work by ${artist.name}`}
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 460px"
                  className="object-cover"
                />
              ) : (
                <HeroMonogram name={artist.name} />
              )}
            </div>
          </section>
        ) : (
          <div
            data-testid="profile-mini-header"
            className="flex items-end justify-between gap-3 px-4 pb-4 pt-6"
          >
            <div className="min-w-0">
              <p className="truncate font-display text-4xl font-semibold leading-none text-ink">
                {artist.name}
              </p>
              {subtitle && <p className="mt-1.5 truncate text-sm text-graphite">{subtitle}</p>}
            </div>
            {openCountLabel && (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-open">
                <span className="h-2 w-2 rounded-full bg-open" aria-hidden />
                {openCountLabel}
              </span>
            )}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Profile sections"
          className="flex gap-6 overflow-x-auto border-b border-line px-4 lg:mt-8"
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
              className={`relative flex min-h-12 items-center justify-center whitespace-nowrap text-[15px] font-semibold ${
                tab === t.id ? "text-ink" : "text-graphite"
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-stencil" aria-hidden />
              )}
            </button>
          ))}
        </div>

        {/* Generous bottom padding so content clears the floating dock */}
        <div className="px-4 pb-24 pt-6">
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
          >
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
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
          </div>

          <div
            role="tabpanel"
            id="panel-about"
            aria-labelledby="tab-about"
            hidden={tab !== "about"}
          >
            <section id="about" className="max-w-[68ch] space-y-5">
              <h2 className="font-display text-5xl font-semibold leading-none text-ink">Meet {artist.name}</h2>
              {artist.bio && <p className="text-[17px] leading-relaxed text-ink">{artist.bio}</p>}
              {city && <p className="text-sm text-stencil">{city}</p>}
              {artist.styles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {artist.styles.map((style) => (
                    <span
                      key={style}
                      className="rounded-md border border-line bg-sheet px-3 py-2 text-sm text-ink"
                    >
                      {style}
                    </span>
                  ))}
                </div>
              )}
              {instagram && (
                <a
                  href={`https://www.instagram.com/${encodeURIComponent(instagram.slice(1))}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-sm text-stencil hover:text-stencil-deep"
                >
                  {instagram} on Instagram
                </a>
              )}
              <PaymentGrid artistName={artist.name} />
            </section>
          </div>
        </div>
      </div>

      <div
        className="artist-dock fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-paper px-4 pt-3 sm:px-8"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-[1256px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-graphite">
              {selectedDate ? "Selected" : "Next open"}
            </p>
            <p className="truncate text-sm font-semibold text-ink">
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
            className="btn btn-primary shrink-0"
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
        onBookSimilar={(item) => bookSimilar(item)}
        onTryOn={(item) => {
          setSheetIndex(null);
          setTryOn(item);
        }}
        restoreFocusRef={openerRef}
      />

      <BookingDrawer
        open={bookingOpen !== null}
        onClose={() => {
          setBookingOpen(null);
          setPreview(null);
        }}
        initialImage={preview}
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

      {tryOn && (
        <TryItOn
          art={[tryOn, ...artist.portfolio.filter((item) => item.id !== tryOn.id && readyStencil(item.imageUrl))].map(
            (item) => ({ label: item.title || "Portfolio piece", src: item.imageUrl })
          )}
          useLabel={`Send this to ${artist.name}`}
          onClose={() => setTryOn(null)}
          onUse={(file) => {
            setTryOn(null);
            bookSimilar(tryOn, file);
          }}
        />
      )}

      <footer className="border-t border-line px-4 py-8 pb-28 sm:px-8">
        <div className="mx-auto flex max-w-[1256px] flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="block text-lg font-semibold text-ink">{artist.name}</span>
            <Link
              href="/tattoo-booking-software"
              className="inline-flex min-h-11 items-center text-sm text-graphite hover:text-stencil transition-colors"
            >
              Tattoo artist? Claim your free ink-book.com link →
            </Link>
            <p className="mt-1 text-xs text-graphite">
              © {new Date().getFullYear()} {artist.name}
              {city ? ` · ${city}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={goToBooking}
            className="inline-flex min-h-11 items-center text-xs text-graphite hover:text-ink"
          >
            Book a Consultation
          </button>
        </div>
      </footer>
    </main>
  );
}
