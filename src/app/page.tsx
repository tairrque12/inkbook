import type { Metadata } from "next";
import Link from "next/link";
import { getArtist } from "@/lib/mock-artists";
import { formatCityDisplay } from "@/lib/format-city";
import {
  buildHomepageJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";
import { SearchArtists } from "./SearchArtists";
import { ProWaitlistCard } from "./ProWaitlistCard";
import { UserNav } from "./UserNav";
import { ArrowIcon } from "./icons";

export const metadata: Metadata = {
  title: "inkbook — Booking pages for tattoo artists",
  description:
    "Your professional booking page, live in 6 quick steps. Replace client DMs with ink-book.",
};

const HOW_IT_WORKS = [
  {
    num: "01",
    title: "Create your account",
    desc: "Sign up with your email. Your profile is yours — no studio required.",
  },
  {
    num: "02",
    title: "Set your availability",
    desc: "Choose which days and time slots you're open for consultations.",
  },
  {
    num: "03",
    title: "Share your link",
    desc: "Drop ink-book.com/you in your bio. Clients book directly — no DMs needed.",
  },
];

const FREE_FEATURES = [
  "Hosted booking page",
  "Consultation request form",
  "Availability calendar",
  "Email notifications",
];

function SiteHeader() {
  return (
    <nav className="flex items-center justify-between px-5 sm:px-8 py-4 md:py-5 border-b border-hairline max-w-6xl mx-auto w-full">
      <Link
        href="/"
        className="font-display text-bone text-xl tracking-tight hover:text-champagne transition-colors"
      >
        inkbook
      </Link>
      <UserNav />
    </nav>
  );
}

function HeroBento({
  images,
  pieceCount,
  location,
}: {
  images: string[];
  pieceCount: number;
  location: string;
}) {
  const hero = images[0];
  const stack = images.slice(1, 3);
  const strip = images.slice(3, 7);

  return (
    <div className="hero-line-4 mt-10 md:mt-12 rounded-sm border border-hairline bg-elevated overflow-hidden">
      <div className="grid grid-cols-12 gap-1.5 p-1.5 sm:p-2">
        {hero && (
          <div className="col-span-7 row-span-2 relative min-h-[220px] sm:min-h-[280px] overflow-hidden rounded-[2px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={hero}
              alt="Miguel tattoo portfolio hero"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        )}
        <div className="col-span-5 grid grid-rows-2 gap-1.5">
          {stack.map((src, i) => (
            <div
              key={src}
              className="relative min-h-[106px] sm:min-h-[136px] overflow-hidden rounded-[2px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Miguel portfolio piece ${i + 2}`}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
          ))}
        </div>
        {strip.length > 0 && (
          <div className="col-span-12 grid grid-cols-4 gap-1.5">
            {strip.map((src, i) => (
              <div
                key={src}
                className="relative aspect-[4/3] overflow-hidden rounded-[2px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Miguel portfolio piece ${i + 4}`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-hairline px-3 sm:px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 shrink-0 rounded-full overflow-hidden border border-hairline bg-canvas">
            {hero && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={hero} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-bone text-sm font-medium truncate">Miguel</p>
            <p className="text-stone text-[11px] truncate">
              {formatCityDisplay(location)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/miguel"
            className="hidden xs:inline-flex sm:inline-flex items-center gap-1.5 text-champagne text-xs hover:text-champagne-hover transition-colors"
          >
            View live page
            <ArrowIcon className="w-3 h-3" />
          </Link>
          <span className="text-stone text-[11px] tabular-nums">
            {pieceCount} pieces
          </span>
        </div>
      </div>
    </div>
  );
}

function FeaturedArtistCard({
  images,
  styles,
  location,
  pieceCount,
}: {
  images: string[];
  styles: string[];
  location: string;
  pieceCount: number;
}) {
  const cover = images[1] ?? images[0];
  return (
    <article className="rounded-sm border border-hairline bg-elevated overflow-hidden mb-2">
      <div className="relative aspect-[16/10] sm:aspect-[21/9] overflow-hidden">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt="Miguel featured tattoo work"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <span className="absolute top-3 left-3 text-[9px] tracking-[0.2em] uppercase text-champagne border border-champagne/40 bg-canvas/80 backdrop-blur-sm px-2.5 py-1.5">
          Live artist page
        </span>
      </div>

      <div className="p-5 sm:p-6 flex flex-col gap-5">
        <div>
          <h3 className="font-display text-2xl text-bone">Miguel</h3>
          <p className="text-stone text-sm mt-1">
            {formatCityDisplay(location)}
            <span className="text-hairline mx-2">·</span>
            <span className="text-stone">@miguel_tattoos</span>
          </p>
          {styles.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {styles.slice(0, 3).map((s) => (
                <span
                  key={s}
                  className="text-[10px] tracking-wide uppercase text-stone border border-hairline px-2.5 py-1"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-px bg-hairline border border-hairline rounded-sm overflow-hidden">
          {[
            { label: "Portfolio", value: `${pieceCount} pieces` },
            { label: "Sessions", value: "$100–$1,000" },
            { label: "Deposit", value: "From $50" },
            { label: "Booking", value: "Open now" },
          ].map((cell) => (
            <div key={cell.label} className="bg-elevated px-3 py-3 sm:px-4">
              <p className="text-[10px] tracking-widest uppercase text-stone mb-1">
                {cell.label}
              </p>
              <p className="text-bone text-sm">{cell.value}</p>
            </div>
          ))}
        </div>

        <Link
          href="/miguel"
          className="inline-flex items-center justify-center gap-2 h-12 bg-champagne text-canvas text-xs tracking-widest uppercase font-semibold hover:bg-champagne-hover transition-colors rounded-sm"
        >
          View Miguel&apos;s Page
          <ArrowIcon className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}

export default function LandingPage() {
  const miguel = getArtist("miguel");
  const portfolioImages =
    miguel?.portfolio.map((p) => p.imageUrl).filter(Boolean) ?? [];
  const pieceCount = portfolioImages.length;
  const location = miguel?.location ?? "Austin, TX";
  const styles = miguel?.styles ?? [];
  const jsonLd = serializeJsonLd(buildHomepageJsonLd());

  return (
    <main className="bg-canvas min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <div className="border-b border-hairline">
        <SiteHeader />
      </div>

      {/* Hero */}
      <section className="relative px-5 sm:px-8 pt-12 pb-14 md:pt-16 md:pb-20 border-b border-hairline overflow-hidden">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-12 xl:gap-16 items-center">
          <div className="max-w-xl">
            <p className="hero-line-1 text-[10px] tracking-[0.35em] text-stone uppercase mb-5">
              — For tattoo artists
            </p>
            <h1 className="hero-line-2 font-display tracking-tight text-bone leading-[1.05] mb-5 text-[2.35rem] sm:text-5xl lg:text-[3.35rem] xl:text-6xl">
              Your booking page.
              <br />
              <span className="italic text-champagne">Live in 6 quick steps.</span>
            </h1>
            <p className="hero-line-3 text-stone text-base md:text-lg font-normal max-w-lg leading-relaxed mb-7">
              Stop managing client DMs. inkbook gives you a professional booking
              page so clients can request consultations, see your work, and book
              — without the back-and-forth.
            </p>
            <div className="hero-line-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 h-12 px-6 bg-champagne text-canvas text-xs tracking-widest uppercase font-semibold hover:bg-champagne-hover transition-colors rounded-sm"
              >
                Get Your Artist Page
                <ArrowIcon className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/miguel"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 h-12 px-6 border border-champagne/40 text-bone text-xs tracking-widest uppercase hover:border-champagne hover:text-champagne transition-colors rounded-sm"
              >
                See Miguel&apos;s Page
              </Link>
            </div>
          </div>

          <div className="w-full min-w-0">
            <HeroBento
              images={portfolioImages}
              pieceCount={pieceCount}
              location={location}
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="py-20 md:py-24 px-5 sm:px-8 border-b border-hairline"
      >
        <div className="max-w-3xl mx-auto">
          <p className="text-[10px] tracking-[0.35em] uppercase text-stone mb-3">
            — How it works
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-12">
            Three steps. <span className="italic text-champagne">That&apos;s it.</span>
          </h2>

          <div className="flex flex-col">
            {HOW_IT_WORKS.map((step, idx) => (
              <div
                key={step.num}
                className={`flex gap-5 sm:gap-8 py-8 ${
                  idx < HOW_IT_WORKS.length - 1 ? "border-b border-hairline" : ""
                }`}
              >
                <p className="font-display italic text-champagne text-3xl sm:text-4xl leading-none w-12 shrink-0">
                  {step.num}
                </p>
                <div>
                  <h3 className="text-bone text-lg font-semibold mb-2">
                    {step.title}
                  </h3>
                  <p className="text-stone text-sm leading-relaxed max-w-md">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Artists */}
      <section
        id="artists"
        className="py-20 md:py-24 px-5 sm:px-8 border-b border-hairline"
      >
        <div className="max-w-5xl mx-auto">
          <p className="text-[10px] tracking-[0.35em] uppercase text-stone mb-3">
            — Artists
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-10">
            Find your <span className="italic text-champagne">artist.</span>
          </h2>

          <FeaturedArtistCard
            images={portfolioImages}
            styles={styles}
            location={location}
            pieceCount={pieceCount}
          />

          <SearchArtists showHeading={false} />
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20 md:py-24 px-5 sm:px-8 border-b border-hairline">
        <div className="max-w-5xl mx-auto">
          <p className="text-[10px] tracking-[0.35em] uppercase text-stone mb-3">
            — Pricing
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-4">
            Simple. <span className="italic text-champagne">No surprises.</span>
          </h2>
          <p className="text-stone text-sm mb-12 max-w-lg">
            Start free. Upgrade when you&apos;re ready to take deposits.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-hairline bg-elevated p-8 flex flex-col gap-6 rounded-sm hover:border-champagne/30 transition-colors">
              <div>
                <p className="text-[10px] tracking-widest uppercase text-stone mb-3">
                  Free
                </p>
                <div className="flex items-end gap-1.5">
                  <p
                    className="text-bone font-display font-normal"
                    style={{ fontSize: "clamp(2.5rem, 6vw, 3.5rem)" }}
                  >
                    $0
                  </p>
                  <p className="text-stone text-sm mb-2">/mo</p>
                </div>
              </div>

              <div className="border-t border-hairline pt-6 flex flex-col gap-3.5">
                {FREE_FEATURES.map((f) => (
                  <div key={f} className="flex items-center gap-3">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-champagne shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-stone text-sm">{f}</span>
                  </div>
                ))}
              </div>

              <Link
                href="/signup"
                className="mt-auto inline-flex items-center justify-center h-11 border border-champagne/40 text-bone text-[11px] tracking-widest uppercase hover:border-champagne hover:text-champagne transition-colors rounded-sm"
              >
                Get Started Free
              </Link>
            </div>

            <ProWaitlistCard />
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-20 md:py-24 px-5 sm:px-8 border-b border-hairline">
        <div className="max-w-3xl mx-auto">
          <div className="border border-champagne/40 bg-elevated px-6 py-12 sm:px-10 sm:py-14 text-center rounded-sm">
            <h2 className="font-display text-3xl md:text-4xl text-bone mb-8 text-balance">
              Put your work{" "}
              <span className="italic text-champagne">in their hands.</span>
            </h2>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 h-12 px-8 bg-champagne text-canvas text-xs tracking-widest uppercase font-semibold hover:bg-champagne-hover transition-colors rounded-sm"
            >
              Get Your Artist Page
              <ArrowIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-5 sm:px-8 py-10">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <span className="font-display text-bone text-lg">inkbook</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link
              href="/tattoo-booking-software"
              className="text-bone hover:text-champagne transition-colors inline-flex items-center min-h-11"
            >
              Free tattoo booking software
            </Link>
            <Link
              href="/miguel"
              className="text-bone hover:text-champagne transition-colors inline-flex items-center gap-1.5 min-h-11"
            >
              See a live example
              <ArrowIcon className="w-3 h-3" />
            </Link>
            <Link
              href="/login"
              className="text-bone hover:text-champagne transition-colors min-h-11 inline-flex items-center"
            >
              Sign in
            </Link>
          </div>
        </div>
        <div className="max-w-5xl mx-auto mt-6 text-xs text-stone">
          © 2026 ink-book.com
        </div>
      </footer>
    </main>
  );
}
