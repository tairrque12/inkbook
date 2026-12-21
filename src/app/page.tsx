import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { getArtist } from "@/lib/mock-artists";
import { formatCityDisplay } from "@/lib/format-city";
import {
  pieceDisplayPlacement,
  pieceDisplayTitle,
} from "@/lib/piece-caption";
import {
  buildHomepageJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import { instagramHandle } from "@/lib/homepage-availability";
import { SearchArtists } from "./SearchArtists";
import { UserNav } from "./UserNav";
import { FeaturedArtistPreview } from "./FeaturedArtistPreview";
import { PortfolioOpenDatesBar } from "./PortfolioOpenDatesBar";
import { ArrowIcon } from "./icons";

export const metadata: Metadata = {
  title: "inkbook — Book real tattoo artists. Artists, get booked.",
  description:
    "Search by city, style, or name and request an open date. Artists: claim a free booking page and take consultation requests.",
  alternates: {
    // Next.js metadata normalizes the root canonical without a trailing slash.
    canonical: CANONICAL_ORIGIN,
  },
};

const FREE_FEATURES = [
  "Hosted booking page",
  "Consultation request form",
  "Availability calendar",
  "Email notifications",
];

const CLIENT_STEPS = [
  {
    title: "Find an artist",
    desc: "Search by city, style, or name and browse real portfolios.",
  },
  {
    title: "Pick an open date",
    desc: "See the artist's live availability before you ask.",
  },
  {
    title: "Send a consultation request",
    desc: "Share your idea and references. The deposit is only requested after the artist approves.",
  },
];

const ARTIST_STEPS = [
  {
    title: "Create your account",
    desc: "Sign up with your email. Your profile is yours — no studio required.",
  },
  {
    title: "Set your availability",
    desc: "Choose which days you're open for consultations.",
  },
  {
    title: "Share your link",
    desc: "Drop ink-book.com/you in your bio. Clients book directly — no DMs needed.",
  },
];

function SiteHeader() {
  return (
    <header className="border-b border-hairline">
      <nav
        className="max-w-[1280px] mx-auto w-full h-16 lg:h-[76px] px-5 lg:px-16 flex items-center justify-between gap-2"
        aria-label="Primary"
      >
        <Link
          href="/"
          className="font-display text-[23px] tracking-[0.01em] text-bone inline-flex items-center min-h-11 min-w-11 hover:text-champagne transition-colors"
        >
          ink<span className="text-champagne font-medium">book</span>
        </Link>
        <div className="flex items-center gap-0 lg:gap-3 shrink-0">
          <Link
            href="/artists"
            className="inline-flex items-center justify-center min-h-11 px-[7px] lg:px-3 text-[13px] lg:text-[15px] font-medium text-bone whitespace-nowrap hover:text-champagne transition-colors"
          >
            Find Artists
          </Link>
          <Link
            href="/tattoo-booking-software"
            className="inline-flex items-center justify-center min-h-11 px-[7px] lg:px-3 text-[13px] lg:text-[15px] font-medium text-bone whitespace-nowrap hover:text-champagne transition-colors"
          >
            For Artists
          </Link>
          <UserNav />
        </div>
      </nav>
    </header>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] tracking-[0.2em] uppercase text-champagne font-bold flex items-center gap-2.5">
      <span className="w-[22px] h-px bg-champagne shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function portfolioCaption(item: {
  title?: string;
  style?: string;
  placement?: string;
}): string | null {
  const title = pieceDisplayTitle(item);
  const placement = pieceDisplayPlacement(item.placement);
  if (title && placement) return `${title} · ${placement}`;
  if (title) return title;
  if (placement) return placement;
  return null;
}

function portfolioByFile(
  portfolio: { imageUrl: string; id: string; title?: string; style?: string; placement?: string }[],
  fileName: string
) {
  return portfolio.find((item) => item.imageUrl.endsWith(fileName));
}

export default function LandingPage() {
  const miguel = getArtist("miguel");
  const portfolio = miguel?.portfolio ?? [];
  const mosaicImages = ["MiguelTat1.JPEG", "MiguelTat4.JPEG", "MiguelTat6.JPEG"]
    .map((file) => portfolioByFile(portfolio, file)?.imageUrl)
    .filter((src): src is string => Boolean(src));
  const stripItems = [
    "MiguelTat2.JPEG",
    "MiguelTat3.JPEG",
    "MiguelTat5.JPEG",
    "8FinalVersion.JPEG",
    "9FinalVersion.JPEG",
    "MiguelTat7.JPEG",
  ]
    .map((file) => portfolioByFile(portfolio, file))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const builtImages = ["MiguelTat4.JPEG", "MiguelTat1.JPEG", "MiguelTat6.JPEG"]
    .map((file) => portfolioByFile(portfolio, file)?.imageUrl)
    .filter((src): src is string => Boolean(src));
  const location = miguel?.location ?? "Austin, TX";
  const styles = miguel?.styles ?? [];
  const styleSummary = styles.slice(0, 3).join(", ");
  const handle = instagramHandle(miguel?.instagram);
  const minPrice = miguel?.pricing?.[0]?.price ?? "$100";
  const mockOpenDates = miguel?.availableDates;
  const jsonLd = serializeJsonLd(buildHomepageJsonLd());

  return (
    <main className="bg-canvas min-h-screen overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <SiteHeader />

      {/* Hero — Search-First Discovery Studio */}
      <section className="px-5 lg:px-16 pt-[26px] pb-[30px] lg:pt-14 lg:pb-[60px] border-b border-hairline">
        <div className="max-w-[1280px] mx-auto grid gap-[22px] lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:items-center">
          <div>
            <div className="hero-line-1">
              <Eyebrow>Clients &amp; tattoo artists</Eyebrow>
            </div>
            <h1 className="hero-line-2 font-display font-medium tracking-[-0.015em] leading-[1.02] text-bone text-[36px] min-[390px]:text-[40px] lg:text-[66px] mt-3 lg:mt-[18px] mb-3 lg:mb-[18px]">
              Book real tattoo artists.
              <br />
              <em className="italic text-champagne font-medium">
                Artists, get booked.
              </em>
            </h1>
            <p className="hero-line-3 text-stone text-base lg:text-lg leading-[1.55] max-w-[600px]">
              <strong className="text-bone font-semibold">Clients:</strong>{" "}
              search by city, style, or name and request an open date.{" "}
              <strong className="text-bone font-semibold">Artists:</strong> claim
              a free booking page and take consultation requests.
            </p>

            <div
              data-ctas
              className="hero-line-4 grid grid-cols-1 gap-2.5 mt-[18px] lg:grid-cols-[auto_auto] lg:justify-start lg:gap-3.5 lg:mt-[26px]"
            >
              <Link
                href="/artists"
                className="inline-flex items-center justify-center min-h-[52px] lg:min-h-14 px-[22px] lg:px-[26px] rounded bg-champagne text-canvas text-[15px] lg:text-base font-semibold hover:bg-champagne-hover transition-colors text-center"
              >
                Find &amp; Book an Artist
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center min-h-[52px] lg:min-h-14 px-[22px] lg:px-[26px] rounded border border-champagne text-champagne text-[15px] lg:text-base font-semibold hover:bg-champagne/10 transition-colors text-center"
              >
                I&apos;m an Artist — Claim Free Page
              </Link>
            </div>

            <div className="mt-5 lg:mt-[30px] lg:max-w-[640px]">
              <SearchArtists variant="hero" showHeading={false} />
            </div>
          </div>

          <FeaturedArtistPreview
            name={miguel?.name ?? "Miguel"}
            slug={miguel?.slug ?? "miguel"}
            location={location}
            styles={styles}
            instagram={miguel?.instagram}
            minPriceLabel={`${minPrice} min`}
            mosaicImages={mosaicImages}
            mockOpenDates={mockOpenDates}
          />
        </div>
      </section>

      {/* Featured Live Artist portfolio strip */}
      <section className="px-5 lg:px-16 pt-10 pb-2 lg:pt-16">
        <div className="max-w-[1280px] mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-1.5">
            <div>
              <Eyebrow>Featured live artist</Eyebrow>
              <h2 className="font-display font-medium text-[30px] lg:text-[42px] leading-[1.08] tracking-[-0.01em] text-bone mt-2.5">
                {miguel?.name ?? "Miguel"}&apos;s{" "}
                <em className="italic text-champagne font-medium">
                  portfolio.
                </em>
              </h2>
              <p className="text-stone text-[15px] mt-2">
                {formatCityDisplay(location)}
                {handle ? ` · ${handle}` : ""}
                {styleSummary ? ` · ${styleSummary}` : ""}
                {" · From "}
                <b className="text-bone font-semibold">{minPrice} min</b>
              </p>
            </div>
            <Link
              href="/artists"
              className="inline-flex items-center gap-1.5 min-h-11 text-champagne font-semibold text-[15px] hover:text-champagne-hover transition-colors"
            >
              Browse Artists
              <ArrowIcon className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-6 gap-1.5 lg:gap-2.5 mt-5 lg:mt-7">
            {stripItems.map((item, i) => {
              const caption = portfolioCaption(item);
              return (
                <figure key={item.id} className="relative">
                  <div className="relative aspect-[3/4] overflow-hidden rounded bg-elevated">
                    <Image
                      src={item.imageUrl}
                      alt={
                        caption
                          ? `${caption} by ${miguel?.name ?? "Miguel"}`
                          : `Tattoo portfolio piece ${i + 1} by ${miguel?.name ?? "Miguel"}`
                      }
                      fill
                      sizes="(max-width: 1024px) 33vw, 16vw"
                      className="object-cover"
                    />
                  </div>
                  {caption && (
                    <figcaption className="text-xs text-stone mt-1.5 leading-snug">
                      {caption}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>

          <PortfolioOpenDatesBar
            slug={miguel?.slug ?? "miguel"}
            name={miguel?.name ?? "Miguel"}
            mockOpenDates={mockOpenDates}
          />
        </div>
      </section>

      {/* Built for artists */}
      <section className="px-5 lg:px-16 py-10 lg:py-16 lg:pb-[72px]">
        <div className="max-w-[1280px] mx-auto">
          <div className="bg-elevated border border-hairline rounded-[14px] overflow-hidden grid lg:grid-cols-[1.1fr_0.9fr]">
            <div className="p-[26px] lg:p-12 grid gap-3.5 lg:gap-[18px] lg:content-center">
              <Eyebrow>Built for artists</Eyebrow>
              <h2 className="font-display font-medium text-[32px] lg:text-[44px] leading-[1.08] tracking-[-0.01em] text-bone">
                Your booking page,{" "}
                <em className="italic text-champagne font-medium">
                  free to claim.
                </em>
              </h2>
              <p className="text-stone text-[15px] leading-[1.55]">
                Stop managing client DMs. Get a professional booking page so
                clients can request consultations, see your availability, and pay
                deposits — all without the back-and-forth.
              </p>
              <ul className="list-none grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-x-3.5">
                {FREE_FEATURES.map((f) => (
                  <li
                    key={f}
                    className="flex gap-2 items-center text-sm text-bone"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-champagne shrink-0"
                      aria-hidden="true"
                    />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center self-start min-h-[52px] px-[22px] rounded bg-champagne text-canvas text-[15px] font-semibold hover:bg-champagne-hover transition-colors"
              >
                I&apos;m an Artist — Claim Free Page
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-canvas lg:gap-2 lg:p-2">
              {builtImages.map((src, i) => (
                <div
                  key={src}
                  className="relative aspect-[3/4] lg:aspect-auto lg:h-full min-h-[160px] overflow-hidden"
                >
                  <Image
                    src={src}
                    alt={`Tattoo portfolio triptych ${i + 1}`}
                    fill
                    sizes="(max-width: 1024px) 33vw, 20vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How it works — dual track */}
      <section
        id="how-it-works"
        className="px-5 lg:px-16 py-12 lg:py-[72px] border-t border-hairline"
      >
        <div className="max-w-[1280px] mx-auto">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="font-display font-medium text-[30px] lg:text-[42px] leading-[1.08] tracking-[-0.01em] text-bone mt-3">
            Two sides,{" "}
            <em className="italic text-champagne font-medium">
              one place.
            </em>
          </h2>

          <div className="grid gap-4 mt-6 lg:grid-cols-2 lg:gap-6 lg:mt-9">
            <div className="bg-elevated border border-hairline rounded-[10px] p-[22px] px-5">
              <p className="text-[11px] tracking-[0.2em] uppercase font-bold text-champagne">
                For clients
              </p>
              <h3 className="font-display font-medium text-2xl text-bone mt-1.5 mb-3.5">
                Book a tattoo
              </h3>
              <ol className="list-none grid gap-3">
                {CLIENT_STEPS.map((step, idx) => (
                  <li
                    key={step.title}
                    className="grid grid-cols-[32px_1fr] gap-3 items-start"
                  >
                    <span className="font-display italic text-champagne text-xl leading-tight">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <b className="block text-[15px] font-semibold text-bone">
                        {step.title}
                      </b>
                      <span className="block text-sm text-stone leading-relaxed mt-0.5">
                        {step.desc}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-2">
                <Link
                  href="/artists"
                  className="inline-flex items-center gap-1.5 min-h-11 text-champagne font-semibold text-[15px] hover:text-champagne-hover transition-colors"
                >
                  Find &amp; Book an Artist
                  <ArrowIcon className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="bg-elevated border border-hairline rounded-[10px] p-[22px] px-5">
              <p className="text-[11px] tracking-[0.2em] uppercase font-bold text-champagne">
                For artists
              </p>
              <h3 className="font-display font-medium text-2xl text-bone mt-1.5 mb-3.5">
                Take bookings
              </h3>
              <ol className="list-none grid gap-3">
                {ARTIST_STEPS.map((step, idx) => (
                  <li
                    key={step.title}
                    className="grid grid-cols-[32px_1fr] gap-3 items-start"
                  >
                    <span className="font-display italic text-champagne text-xl leading-tight">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <b className="block text-[15px] font-semibold text-bone">
                        {step.title}
                      </b>
                      <span className="block text-sm text-stone leading-relaxed mt-0.5">
                        {step.desc}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 min-h-11 text-champagne font-semibold text-[15px] hover:text-champagne-hover transition-colors"
                >
                  Claim your free page
                  <ArrowIcon className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-hairline px-5 lg:px-16 py-7 lg:pb-8">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div>
            <span className="font-display text-[22px] text-bone">
              ink<span className="text-champagne font-medium">book</span>
            </span>
            <p className="text-stone text-[13px] mt-0.5">
              Booking pages for tattoo artists. Real portfolios for clients.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4">
            <Link
              href="/artists"
              className="inline-flex items-center min-h-11 min-w-11 text-bone text-sm hover:text-champagne transition-colors"
            >
              Find Artists
            </Link>
            <Link
              href="/tattoo-booking-software"
              className="inline-flex items-center min-h-11 min-w-11 text-bone text-sm hover:text-champagne transition-colors"
            >
              For Artists
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center min-h-11 min-w-11 text-bone text-sm hover:text-champagne transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/privacy"
              className="inline-flex items-center min-h-11 min-w-11 text-bone text-sm hover:text-champagne transition-colors"
            >
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
