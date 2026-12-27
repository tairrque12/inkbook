import Link from "next/link";
import { buildHomepageJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { pageMetadata } from "@/lib/seo";
import { BookStage } from "./home/BookStage";
import { SiteFooter, SiteHeader } from "./SiteChrome";

export const metadata = pageMetadata({
  title: "Tattoo Booking Software for Artists, Out of the DMs | InkBook",
  description:
    "InkBook is a free booking platform for tattoo artists. Clients send the idea, the spot, the size and the day in one request, and you approve every booking.",
  path: "/",
});

const CHAPTERS = [
  {
    title: "No more DMs.",
    text: "A week of back and forth becomes one page: the idea, the spot, the size, the photos and the day.",
  },
  {
    title: "Point to the spot.",
    text: "Clients tap a body map and set the size against a phone. Nobody has to guess what “medium” means.",
  },
  {
    title: "Real open days.",
    text: "Artists mark the days they work, and clients only see what’s free. Once a booking is confirmed, that day closes itself.",
  },
  {
    title: "Booked in ink.",
    text: "The artist sends a price, a deposit and a date. The client says yes, and it’s in the book for both of them.",
  },
];

const PROMISES = [
  ["We never touch your deposit.", "It goes straight from client to artist, through the artist’s own Stripe, Square or Cash App link."],
  ["Clients don’t need an account.", "They send a request and get a private page with the offer, the messages and the booking."],
  ["Nobody books you by surprise.", "A request is only a request. The artist sets the price and the day, or says no."],
];

export default function LandingPage() {
  const jsonLd = serializeJsonLd(buildHomepageJsonLd());

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="relative z-20">
        <SiteHeader />
      </div>

      <main>
        <BookStage
          hero={
            <>
              <p aria-hidden className="stage-title font-display text-sun">Ink<br className="sm:hidden" />book</p>
              <div className="absolute inset-x-0 bottom-4 mx-auto flex max-w-[1320px] flex-col gap-3 px-4 sm:bottom-8 sm:px-8 sm:flex-row sm:items-end sm:justify-between">
                <h1 className="max-w-[24ch] text-[25px] sm:max-w-[14ch] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[28px] lg:text-[38px]">
                  Tattoo booking software, out of the DMs.
                </h1>
                <div data-ctas className="flex flex-col gap-2 sm:flex-row">
                  <Link href="/signup" className="btn order-2 min-h-[52px] whitespace-nowrap bg-sheet px-6 hover:bg-ink hover:text-white sm:order-1 sm:min-h-[64px]">
                    I&apos;m an artist, claim my page
                  </Link>
                  <Link href="/artists" className="btn btn-primary min-h-[60px] whitespace-nowrap px-8 text-xl sm:order-2 sm:min-h-[64px]">
                    Start a tattoo
                  </Link>
                </div>
              </div>
            </>
          }
          chapters={CHAPTERS.map((c) => (
            <div key={c.title}>
              <h2 className="font-display stage-heading leading-[0.86]">{c.title}</h2>
              <p className="mt-3 max-w-[34ch] text-lg font-medium leading-snug lg:mt-6 lg:text-[22px]">{c.text}</p>
            </div>
          ))}
        />

        <section className="relative bg-ink text-white">
          <ul className="mx-auto max-w-[1320px] px-4 py-20 sm:px-8 lg:py-36">
            {PROMISES.map(([title, text]) => (
              <li key={title} className="swing border-t-2 border-white/25 py-8 first:border-t-0 lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-16 lg:py-14">
                <h2 className="font-display text-[clamp(3.4rem,7.6vw,7.4rem)] leading-[0.88] text-sun">{title}</h2>
                <p className="mt-4 max-w-[40ch] text-lg leading-relaxed text-white/85 lg:mt-0">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="pricing" className="bg-sheet">
          <div className="mx-auto grid max-w-[1320px] gap-8 px-4 py-16 sm:px-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-24 lg:py-28">
            <p aria-hidden className="font-display text-[clamp(12rem,30vw,27rem)] leading-[1.02]">$0</p>
            <div>
              <h2 className="text-[30px] font-extrabold leading-[1.05] tracking-[-0.02em] lg:text-[46px]">
                $0 for artists. $0 for clients.
              </h2>
              <p className="mt-4 max-w-[46ch] text-lg font-medium leading-snug lg:text-xl">
                Your page, requests, calendar and price ranges cost nothing, and there’s no paid plan to buy today. After you
                approve a request, you send your own deposit link from Stripe, Square or Cash App.
              </p>
              <Link href="/pricing" className="btn mt-6 bg-ink px-7 text-white hover:bg-sun hover:text-ink">
                See what’s included
              </Link>
            </div>
          </div>
        </section>

        <section className="grid lg:grid-cols-2">
          {(
            [
              ["/artists", "Getting tattooed?", "Find an artist and send your idea.", "bg-paper"],
              ["/signup", "Doing the tattooing?", "Claim your page for $0.", "bg-sun"],
            ] as const
          ).map(([href, title, text, bg]) => (
            <Link
              key={href}
              href={href}
              className={`group flex min-h-[44svh] flex-col justify-between gap-10 px-4 py-10 transition-colors hover:bg-ink hover:text-white sm:px-8 lg:min-h-[62svh] lg:px-14 lg:py-14 ${bg}`}
            >
              <span className="font-display text-[clamp(4.4rem,9.4vw,9.6rem)] leading-[0.84]">{title}</span>
              <span className="flex items-end justify-between gap-6 text-xl font-bold lg:text-2xl">
                {text}
                <svg aria-hidden viewBox="0 0 48 48" className="h-12 w-12 shrink-0 transition-transform duration-300 group-hover:translate-x-2 lg:h-16 lg:w-16" fill="none" stroke="currentColor" strokeWidth="5">
                  <path d="M4 24h38M26 8l16 16-16 16" />
                </svg>
              </span>
            </Link>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
