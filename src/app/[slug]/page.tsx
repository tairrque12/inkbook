import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { getArtist, type ArtistProfile, type PricingTier, type PortfolioItem } from "@/lib/mock-artists";
import { buildArtistMetadata } from "@/lib/artist-metadata";
import { BookingSection } from "./BookingSection";
import { PaymentGrid } from "./PaymentGrid";
import { PortfolioGallery } from "./PortfolioGallery";
import "./storefront.css";
import { StickyHeader } from "./StickyHeader";

export const dynamic = "force-dynamic";

async function getArtistProfile(slug: string): Promise<ArtistProfile | undefined> {
  // Try Supabase first
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data } = await db.from("artists").select("*").eq("slug", slug).single();
    if (data) {
      return {
        slug: data.slug,
        name: data.name,
        location: data.location || "",
        bio: data.bio || "",
        styles: data.styles || [],
        instagram: data.instagram || "",
        portfolio: (data.portfolio ?? []).map(
          (item: Omit<PortfolioItem, "id"> & { id?: string }, idx: number) => ({
            ...item,
            id: item.id ?? `db-${idx}`,
          })
        ),
        pricing: data.pricing && (data.pricing as PricingTier[]).length > 0
          ? (data.pricing as PricingTier[])
          : undefined,
        availableDates: data.available_dates ?? [],
      };
    }
  }
  // Fall back to mock data
  return getArtist(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const artist = await getArtistProfile(slug);
    return buildArtistMetadata(artist);
  } catch {
    return buildArtistMetadata(undefined);
  }
}

export default async function ArtistPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const artist = await getArtistProfile(slug);

  if (!artist) notFound();

  const featured = artist.portfolio[0];
  const hasPricing = Boolean(artist.pricing?.length || artist.slug === "miguel");

  return (
    <main id="top" className="artist-storefront min-h-screen">
      <StickyHeader artistName={artist.name} hasPricing={hasPricing} hasPortfolio={artist.portfolio.length > 0} />

      <section className={`mx-auto grid max-w-7xl items-center gap-8 px-5 py-8 sm:px-8 md:gap-12 md:py-14 lg:gap-20 ${featured ? "md:grid-cols-[1fr_1.05fr]" : ""}`}>
        <div className="order-2 space-y-6 md:order-1">
          <p className="text-xs font-medium uppercase tracking-[.17em] text-gold">Tattoo artist{artist.location && ` · ${artist.location}`}</p>
          <h1 className="artist-heading text-[clamp(3.25rem,8vw,7.25rem)] break-words">{artist.name}</h1>
          <p className="artist-heading text-3xl text-[#E0D9CD] sm:text-4xl">Art made for you.</p>
          {artist.styles.length > 0 && <p className="max-w-md text-base leading-relaxed text-muted">{artist.styles.join(" · ")}</p>}
          <div className="flex flex-wrap gap-3">
            <a href="#book" className="artist-primary">Start your tattoo <span aria-hidden>↗</span></a>
            {featured && <a href="#work" className="artist-secondary">Explore my work</a>}
          </div>
          <a href="#availability" className="inline-flex min-h-11 items-center gap-3 border-t border-white/15 pt-3 text-sm text-[#D2C9B9]">
            <span className="h-2 w-2 rounded-full bg-[#8DA794]" aria-hidden />
            View upcoming availability <span aria-hidden>↗</span>
          </a>
        </div>
        {featured && <div className="order-1 relative aspect-[5/4] overflow-hidden rounded-sm bg-[#1A1918] md:order-2 md:aspect-[4/5] md:max-h-[680px]">
          <Image src={featured.imageUrl} fill priority sizes="(max-width: 767px) 100vw, 55vw"
            alt={featured.title || `Tattoo artwork by ${artist.name}`} className="object-cover"/>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"/>
          <p className="absolute bottom-4 left-4 text-xs font-medium text-white">Tattoo work by {artist.name}</p>
        </div>}
      </section>

      {artist.portfolio.length > 0 && <section id="work" data-testid="portfolio-section" className="border-t border-white/10 px-5 py-14 sm:px-8 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <h2 className="artist-heading text-4xl md:text-5xl">Selected work</h2>
            <p className="text-sm text-muted">{artist.portfolio.length} {artist.portfolio.length === 1 ? "piece" : "pieces"}</p>
          </div>
          <PortfolioGallery items={artist.portfolio}/>
        </div>
      </section>}

      <section id="about" className="border-t border-white/10 bg-[#151412] px-5 py-14 sm:px-8 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-[1fr_1.4fr] md:gap-16">
          <div>
            <h2 className="artist-heading text-4xl md:text-5xl">Meet {artist.name}</h2>
            {artist.location && <p className="mt-4 text-sm text-gold">{artist.location}</p>}
          </div>
          <div>
            {artist.bio && <p className="max-w-2xl text-lg leading-relaxed text-[#D2C9B9]">{artist.bio}</p>}
            {artist.styles.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{artist.styles.map(style => <span key={style} className="rounded-full border border-white/15 px-3 py-2 text-xs text-muted">{style}</span>)}</div>}
          </div>
        </div>
      </section>

      {/* Pricing guide — shown if artist has pricing set */}
      {(artist.pricing && artist.pricing.length > 0) || artist.slug === "miguel" ? (
      <section id="pricing" className="border-t border-white/10 py-14 px-5 sm:px-8 md:py-20 bg-[#101010]">
        <div className="max-w-7xl mx-auto">
          <div>
            
            <h2 className="artist-heading text-4xl md:text-5xl text-cream mb-3">What to Expect</h2>
            <p className="text-muted text-sm mb-10">No surprises. Every tier below includes a required deposit to hold your date.</p>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${artist.slug === "miguel" ? "md:grid-cols-4" : ""}`}>
            {artist.slug === "miguel" ? (
              <>
                <div className="border border-white/15 rounded-sm bg-[#171717] p-5 flex flex-col gap-3">
                  <p className="text-gold text-xs tracking-widest uppercase">Small</p>
                  <div>
                    <p className="text-cream text-3xl font-light">$100</p>
                    <p className="text-muted text-xs mt-0.5">minimum</p>
                  </div>
                  <div className="border-t border-border pt-3 flex flex-col gap-1.5">
                    <p className="text-muted text-sm">1–2 hours</p>
                    <p className="text-muted text-sm">$50 deposit to book</p>
                  </div>
                  <p className="text-muted text-sm leading-relaxed">Simple symbols, words, dates, minimal designs, small fine line pieces</p>
                </div>
                <div className="border border-white/15 rounded-sm bg-[#171717] p-5 flex flex-col gap-3">
                  <p className="text-gold text-xs tracking-widest uppercase">Half Day</p>
                  <div>
                    <p className="text-cream text-3xl font-light">$400–600</p>
                    <p className="text-muted text-xs mt-0.5">estimated</p>
                  </div>
                  <div className="border-t border-border pt-3 flex flex-col gap-1.5">
                    <p className="text-muted text-sm">3–5 hours</p>
                    <p className="text-muted text-sm">$100 deposit to book</p>
                  </div>
                  <p className="text-muted text-sm leading-relaxed">Detailed forearm pieces, portraits, animals, medium geometric work</p>
                </div>
                <div className="border border-gold/70 rounded-sm p-5 flex flex-col gap-3 relative bg-gold/5">
                  <p className="text-gold text-xs tracking-widest uppercase">Full Day</p>
                  <div>
                    <p className="text-cream text-3xl font-light">$800–1,000</p>
                    <p className="text-muted text-xs mt-0.5">estimated</p>
                  </div>
                  <div className="border-t border-gold/20 pt-3 flex flex-col gap-1.5">
                    <p className="text-muted text-sm">6+ hours</p>
                    <p className="text-muted text-sm">$100 deposit to book</p>
                  </div>
                  <p className="text-muted text-sm leading-relaxed">Full inner/outer arm, upper arm, large back pieces, chest pieces, full thigh pieces</p>
                </div>
                <div className="border border-white/15 rounded-sm bg-[#171717] p-5 flex flex-col gap-3">
                  <p className="text-gold text-xs tracking-widest uppercase">Full Sleeve</p>
                  <div>
                    <p className="text-cream text-3xl font-light">$800–1,000</p>
                    <p className="text-muted text-xs mt-0.5">per session</p>
                  </div>
                  <div className="border-t border-border pt-3 flex flex-col gap-1.5">
                    <p className="text-muted text-sm">4–5 full day sessions</p>
                    <p className="text-muted text-sm">$100 deposit per session</p>
                  </div>
                  <p className="text-muted text-sm leading-relaxed">Discounts may be available — Miguel will discuss directly during your consultation.</p>
                </div>
              </>
            ) : (
              artist.pricing!.map((tier) => (
                <div key={tier.label} className="border border-white/15 rounded-sm bg-[#171717] p-5 flex flex-col gap-3">
                  <p className="text-gold text-xs tracking-widest uppercase">{tier.label}</p>
                  <div>
                    <p className="text-cream text-2xl font-light">{tier.price}</p>
                    {tier.hours && <p className="text-muted text-xs mt-0.5">{tier.hours}</p>}
                  </div>
                  {tier.deposit && (
                    <div className="border-t border-border pt-3">
                      <p className="text-muted text-xs">{tier.deposit} deposit to book</p>
                    </div>
                  )}
                  {tier.description && (
                    <p className="text-muted text-sm leading-relaxed">{tier.description}</p>
                  )}
                </div>
              ))
            )}
          </div>

          <p className="text-muted text-xs mt-8">
            All prices are estimates. Final cost depends on complexity, detail level, and placement.
            Deposits are applied to the total cost of your tattoo.
          </p>

          {artist.slug === "miguel" && (
            <div>
              <PaymentGrid />
            </div>
          )}
        </div>
      </section>
      ) : null}

      {/* Booking + Calendar */}
      <BookingSection availableDates={artist.availableDates} artistName={artist.name} location={artist.location} slug={artist.slug} />

      {/* Footer */}
      <footer className="border-t border-border px-6 py-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="text-cream font-semibold text-lg">{artist.name}</span>
            <Link href="/" className="block text-sm text-muted mt-2 hover:text-cream">Powered by Inkbook ↗</Link>
            <p className="text-muted text-xs mt-1">© 2026 {artist.name} · {artist.location}</p>
          </div>
          <div className="flex gap-6 text-xs text-muted">
            {artist.instagram && (
              <a href={artist.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-cream transition-colors">
                {artist.instagram.includes("instagram.com") ? `@${artist.instagram.split("/").filter(Boolean).pop()}` : artist.instagram}
              </a>
            )}
            <a href="#book" className="hover:text-cream transition-colors">Book a Consultation</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
