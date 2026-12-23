import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getArtist } from "@/lib/mock-artists";
import { formatCityDisplay } from "@/lib/format-city";
import { buildHomepageJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import { BodySpotPreview } from "./BodyMap";
import { ArrowIcon } from "./icons";
import { PortfolioOpenDatesBar } from "./PortfolioOpenDatesBar";
import { SearchArtists } from "./SearchArtists";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { StencilReveal } from "./StencilReveal";

export const metadata: Metadata = {
  title: "inkbook: book a tattoo artist without the DMs",
  description:
    "Show a tattoo artist what you want and where it goes. They send back a price and a date. Artists get a free booking page.",
  alternates: {
    // Next.js metadata normalizes the root canonical without a trailing slash.
    canonical: CANONICAL_ORIGIN,
  },
};

const THREAD: { from: "client" | "artist"; text: string; day?: string }[] = [
  { day: "Monday", from: "client", text: "hey how much for a forearm piece" },
  { from: "artist", text: "Depends on size and detail. What are you thinking?" },
  { from: "client", text: "like medium? a samurai" },
  { day: "Wednesday", from: "artist", text: "Got any reference pics? Which arm? Black and grey or color?" },
  { from: "client", text: "left. black and grey i think" },
  { day: "Friday", from: "artist", text: "How many inches roughly" },
  { from: "client", text: "not sure lol. when are you free" },
];

const BRIEF = [
  ["Size", "9 in, about a sheet of paper"],
  ["Look", "Black & grey"],
  ["Session", "Full Day, $800–$1,000"],
  ["Wants", "Tue, Jan 5"],
] as const;

const STEPS = [
  {
    title: "You send a brief",
    text: "Tap the spot on a body map, set the size, add photos. Try the design on a picture of your own arm first.",
  },
  {
    title: "The artist sends an offer",
    text: "A price, a date and a time, based on what you actually want. No guessing from a one-line message.",
  },
  {
    title: "You accept it",
    text: "One tap on your private page. If there's a deposit, you pay the artist through their own link.",
  },
  {
    title: "The date is yours",
    text: "It comes off the artist's calendar and goes on yours. Prep notes and messages stay on the same page.",
  },
];

const ARTIST_GETS = [
  ["Requests you can quote", "Spot, size, color, budget, dates and photos arrive together, every time."],
  ["Offers in under a minute", "Pick one of your open days, set a price and deposit, send. They accept or they don't."],
  ["A calendar that keeps itself", "When you confirm a deposit, that day closes on your page."],
  ["Your deposit link, your money", "Paste your own Stripe, Square or Cash App link. Deposits go straight to you."],
];

export default function LandingPage() {
  const miguel = getArtist("miguel")!;
  const jsonLd = serializeJsonLd(buildHomepageJsonLd());
  const wall = ["MiguelTat4", "MiguelTat2", "MiguelTat7", "9FinalVersion"].flatMap(
    (file) => miguel.portfolio.find((item) => item.imageUrl.includes(`/${file}.`)) ?? []
  );

  return (
    <div className="min-h-screen overflow-x-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SiteHeader />

      <main>
        <section className="mx-auto grid max-w-[1320px] gap-8 px-4 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-14 lg:pt-0">
          <div className="lg:flex lg:flex-col lg:justify-center lg:py-12">
            <h1 className="font-display text-[clamp(3.6rem,8.4vw,7.75rem)] font-semibold leading-[0.84] text-ink">
              Get tattooed without the DMs.
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-graphite">
              Show an artist exactly what you want and where it goes. They send back a price and a date. That&apos;s the
              whole conversation.
            </p>
            <div data-ctas className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link href="/artists" className="btn btn-primary min-h-[52px] px-7">
                Find an artist
              </Link>
              <Link href="/signup" className="btn btn-line min-h-[52px] px-7">
                I&apos;m an artist, claim my page
              </Link>
            </div>
            <div className="mt-8 max-w-[620px]">
              <SearchArtists variant="hero" showHeading={false} />
            </div>
          </div>
          <figure className="-mx-4 sm:mx-0">
            <StencilReveal
              photo="/portfolio/MiguelTat6.JPEG"
              stencil="/stencils/MiguelTat6.webp"
              alt="Samurai mask forearm tattoo by Miguel, shown half as its stencil and half finished"
              priority
              sizes="(max-width: 1023px) 100vw, 480px"
              position="50% 38%"
              className="relative aspect-[4/5] w-full lg:aspect-auto lg:h-[min(calc(100dvh-104px),820px)] lg:min-h-[560px]"
            />
            <figcaption className="px-4 py-2.5 text-sm text-graphite sm:px-0">
              Samurai mask by{" "}
              <Link href="/miguel" className="font-semibold text-stencil">
                Miguel
              </Link>
              , stencil to skin. Drag it.
            </figcaption>
          </figure>
        </section>

        <section className="mx-auto max-w-[1320px] px-4 pt-20 sm:px-8 lg:pt-32">
          <h2 className="max-w-[17ch] font-display text-[clamp(2.9rem,5.6vw,5rem)] font-semibold leading-[0.9] text-ink">
            A week of messages, or one brief.
          </h2>
          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-2 lg:gap-20">
            <div>
              <h3 className="text-lg font-semibold text-ink">How it goes in DMs</h3>
              <ol className="mt-5 flex flex-col gap-2">
                {THREAD.map((m, i) => (
                  <li key={i} className={`flex flex-col ${m.from === "client" ? "items-start" : "items-end"}`}>
                    {m.day && <span className="mb-1 mt-3 self-center text-sm text-graphite">{m.day}</span>}
                    <span
                      className={`max-w-[80%] rounded-md px-3.5 py-2.5 text-[15px] ${
                        m.from === "client" ? "bg-line text-ink" : "border border-line text-graphite"
                      }`}
                    >
                      {m.text}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-[15px] text-graphite">Five days in. No price, no date, no booking.</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-ink">The same request on inkbook</h3>
              <div className="mt-5 rounded-md border border-stencil/30 bg-sheet p-5 sm:p-7">
                <div className="flex gap-5">
                  <BodySpotPreview spot={{ zone: "left-forearm", view: "front" }} className="h-52 w-auto shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xl font-semibold text-ink">Left forearm</p>
                    <p className="mt-2 text-[15px] leading-relaxed text-graphite">
                      &ldquo;Samurai mask with the dragon helmet, like your forearm piece but with more smoke toward the
                      wrist.&rdquo;
                    </p>
                    <div className="mt-4 flex gap-2">
                      {["MiguelTat6", "MiguelTat2"].map((f) => (
                        <Image
                          key={f}
                          src={`/portfolio/${f}.JPEG`}
                          alt="Reference photo"
                          width={64}
                          height={64}
                          className="h-16 w-16 rounded-md object-cover"
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <dl className="mt-6">
                  {BRIEF.map(([term, detail]) => (
                    <div key={term} className="flex justify-between gap-4 border-t border-line py-2.5 text-[15px]">
                      <dt className="text-graphite">{term}</dt>
                      <dd className="text-right font-semibold text-ink">{detail}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="mt-5 text-[15px] text-graphite">
                Sent in one go. Ready to quote. Both sides here are made-up examples.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1320px] px-4 pt-20 sm:px-8 lg:pt-32">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h2 className="font-display text-[clamp(2.9rem,5.6vw,5rem)] font-semibold leading-[0.9] text-ink">
                {miguel.name}
              </h2>
              <p className="mt-3 text-[17px] text-graphite">
                {formatCityDisplay(miguel.location)}. {miguel.styles.slice(0, 3).join(", ")}. From{" "}
                {miguel.pricing?.[0]?.price ?? "$100"}.
              </p>
            </div>
            <Link href="/artists" className="btn btn-quiet -mx-3">
              Browse all artists
              <ArrowIcon className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {wall.map((item) => (
              <Link key={item.id} href="/miguel" className="group">
                <span className="relative block aspect-[3/4] overflow-hidden rounded-md bg-sheet">
                  <Image
                    src={item.imageUrl}
                    alt={`${item.title} by ${miguel.name}`}
                    fill
                    sizes="(max-width: 1023px) 50vw, 310px"
                    className="object-cover"
                  />
                </span>
                <span className="mt-2 block text-[15px] font-semibold text-ink group-hover:text-stencil">
                  {item.title}
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-7 border-t border-line pt-5">
            <PortfolioOpenDatesBar slug={miguel.slug} name={miguel.name} mockOpenDates={miguel.availableDates} />
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-[1320px] px-4 py-20 sm:px-8 lg:py-32">
          <h2 className="max-w-[16ch] font-display text-[clamp(2.9rem,5.6vw,5rem)] font-semibold leading-[0.9] text-ink">
            From idea to appointment
          </h2>
          <ol className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span aria-hidden className="font-display text-6xl font-semibold leading-none text-stencil">
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-graphite">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-stencil text-white">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-4 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-20 lg:py-28">
            <div>
              <h2 className="font-display text-[clamp(3.2rem,6.4vw,6rem)] font-semibold leading-[0.88]">
                Artists: tattoo more, type less.
              </h2>
              <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-white/85">
                One link for your bio. Everything a client would have messaged you, already filled in.
              </p>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Link href="/signup" className="btn bg-white px-7 text-stencil hover:bg-paper">
                  Claim your free page
                </Link>
                <Link href="/tattoo-booking-software" className="btn border border-white/50 px-7 text-white hover:bg-stencil-deep">
                  See how it works
                </Link>
              </div>
            </div>
            <dl className="lg:pt-3">
              {ARTIST_GETS.map(([title, text]) => (
                <div key={title} className="border-t border-white/30 py-5">
                  <dt className="text-xl font-semibold">{title}</dt>
                  <dd className="mt-1 max-w-[56ch] text-[16px] leading-relaxed text-white/85">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
