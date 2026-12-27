import Link from "next/link";
import { ArrowIcon } from "../icons";
import { SiteFooter, SiteHeader } from "../SiteChrome";
import { PagePreview } from "../PagePreview";
import { getArtist } from "@/lib/mock-artists";
import { pageMetadata } from "@/lib/seo";
import {
  buildTattooBookingSoftwareJsonLd,
  serializeJsonLd,
  TATTOO_BOOKING_SOFTWARE_FAQS,
} from "@/lib/structured-data";

export const metadata = pageMetadata({
  title: "Tattoo Booking Software for Custom Work, Free | InkBook",
  description:
    "Free tattoo booking software built for custom requests: portfolio pieces, a body map, sizing, live open days and price ranges. You approve every booking. No client accounts.",
  path: "/tattoo-booking-software",
});

const miguel = getArtist("miguel");
const MIGUEL_PHOTOS = (miguel?.portfolio ?? []).slice(0, 3).map((piece) => piece.imageUrl);

const CUSTOM = [
  ["Your work comes first", "Clients start from a piece in your portfolio and tell you what to change."],
  ["The exact spot", "They tap a body map, front or back, instead of typing “upper arm-ish”."],
  ["The real size", "They set inches against a phone, so “medium” means something."],
  ["Months of open days", "They see only the days you marked open, and can say they’re flexible."],
  ["Your price ranges", "Clients see what a session costs before they ask. You set the final price."],
  ["You say yes first", "Nothing is booked until you approve it and send your offer."],
] as const;

const BOOKING_STEPS = [
  {
    num: "01",
    title: "The idea",
    desc: "Clients start from one of your pieces, say what they want, and add photos or a try-on.",
  },
  {
    num: "02",
    title: "Where, how big, when",
    desc: "They tap the spot on a body map, set a size, see your price range, and pick one of your open days.",
  },
  {
    num: "03",
    title: "One clear request",
    desc: "It all reaches you together. No client account. No payment until they accept your offer.",
  },
] as const;

const COMPARISON_ROWS = [
  {
    label: "Pricing clarity",
    elsewhere: "Guesswork until you reply",
    inkbook: "Session tiers and ranges shown up front",
  },
  {
    label: "Scheduling",
    elsewhere: "Back-and-forth DMs for open days",
    inkbook: "Live calendar or flexible-date request",
  },
  {
    label: "Brief & references",
    elsewhere: "Scattered photos across chats",
    inkbook: "Pinned portfolio piece + up to 3 refs in one brief",
  },
  {
    label: "Client friction",
    elsewhere: "App installs or Linktree hops",
    inkbook: "Zero client login — book from your public page",
  },
  {
    label: "Cost",
    elsewhere: "Paid link tools or unpaid DM time",
    inkbook: "$0 a month for artists, $0 for clients",
  },
] as const;

export default function TattooBookingSoftwarePage() {
  const jsonLd = serializeJsonLd(buildTattooBookingSoftwareJsonLd());

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <SiteHeader />
      <main>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1320px] gap-10 px-4 pb-16 pt-9 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-16 lg:pb-24 lg:pt-14">
        <div>
          <h1 className="font-display text-[clamp(4.2rem,10.5vw,10rem)] leading-[0.86] text-ink">
            Tattoo booking software for custom work.
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg font-medium leading-snug lg:text-xl">
            Not salon time slots. Clients send you the piece, the spot, the size and the day in one request. You approve
            it before anything is booked, and they never make an account.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn btn-primary min-h-[60px] px-7 text-lg">
              Claim your free ink-book.com link
            </Link>
            <Link href="/miguel" className="btn btn-line min-h-[60px] px-7 text-lg">
              Try Miguel’s live page
            </Link>
          </div>
        </div>
        <Link href="/miguel" aria-label="Open Miguel’s live booking page" className="block max-w-[400px] transition-transform duration-300 hover:-translate-y-1">
          <PagePreview slug="miguel" name="Miguel" line="Austin, TX · Realism" photos={MIGUEL_PHOTOS} />
          <span className="mt-2 block text-[15px] font-semibold underline underline-offset-4">This one’s real. Tap to try it.</span>
        </Link>
      </section>

      {/* What makes it a tattoo tool */}
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 lg:py-28">
          <h2 className="max-w-[14ch] font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.88] text-sun">Built around the tattoo, not a time slot</h2>
          <ul className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {CUSTOM.map(([title, text]) => (
              <li key={title} className="border-t-2 border-white/30 pt-4">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-1.5 text-lg leading-snug text-white/85">{text}</p>
              </li>
            ))}
          </ul>
          <Link href="/signup" className="btn mt-12 min-h-[60px] bg-sun px-7 text-lg text-ink hover:bg-white">
            Claim your free ink-book.com link
          </Link>
        </div>
      </section>

      {/* 3-step booking */}
      <section className="px-4 sm:px-8 py-16 md:py-20 border-b border-ink/10">
        <div className="mx-auto max-w-[1256px]">
          <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.9] text-ink mb-3">
            How a client books —{" "}
            without endless DMs
          </h2>
          <p className="text-[15px] text-graphite mb-12 max-w-2xl">
            Three steps on your public page. Then you send one offer with a price, date and deposit, and they accept it.
          </p>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {BOOKING_STEPS.map((step) => (
              <li
                key={step.num}
                className="border-t-2 border-stencil pt-5"
              >
                <h3 className="text-xl font-semibold text-ink mb-2">
                  {step.title}
                </h3>
                <p className="text-[15px] text-graphite leading-relaxed">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Comparison */}
      <section className="px-4 sm:px-8 py-16 md:py-20 border-b border-ink/10">
        <div className="mx-auto max-w-[1256px]">
          <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.9] text-ink mb-3">
            Instagram DMs / Linktree{" "}
            vs. InkBook
          </h2>
          <p className="text-[15px] text-graphite mb-10 max-w-2xl">
            Same client, same tattoo, two ways to get there.
          </p>

          <div className="overflow-x-auto border border-ink/10 rounded-md">
            <table className="w-full table-fixed text-left text-[14px] sm:text-[15px]">
              <thead className="bg-sheet">
                <tr className="border-b border-ink/10">
                  <th className="px-2.5 py-3 font-medium sm:px-4 text-graphite">Workflow</th>
                  <th className="px-2.5 py-3 font-medium sm:px-4 text-graphite">
                    DMs / Linktree
                  </th>
                  <th className="px-2.5 py-3 font-medium sm:px-4 text-stencil">
                    InkBook
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-ink/10 last:border-0"
                  >
                    <th
                      scope="row"
                      className="px-2.5 py-4 sm:px-4 font-medium text-ink align-top"
                    >
                      {row.label}
                    </th>
                    <td className="px-2.5 py-4 sm:px-4 text-graphite align-top">
                      {row.elsewhere}
                    </td>
                    <td className="px-2.5 py-4 sm:px-4 text-ink align-top">
                      {row.inkbook}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 sm:px-8 py-16 md:py-20 border-b border-ink/10">
        <div className="mx-auto max-w-[1256px]">
          <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.9] text-ink mb-10">
            Questions artists ask
          </h2>
          <dl className="flex flex-col gap-8">
            {TATTOO_BOOKING_SOFTWARE_FAQS.map((faq) => (
              <div key={faq.question} className="border-b border-ink/10 pb-8 last:border-0">
                <dt className="text-xl font-semibold text-ink mb-2">
                  {faq.question}
                </dt>
                <dd className="max-w-[68ch] text-[15px] text-graphite leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="px-4 sm:px-8 py-16 md:py-20">
        <div className="mx-auto max-w-[1256px]">
          <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.9] text-ink mb-8">
            Ready for a booking page that{" "}
            isn&apos;t a DM thread?
          </h2>
          <Link
            href="/signup"
            className="btn btn-primary px-7"
          >
            Claim your free ink-book.com link
            <ArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      </main>
      <SiteFooter />
    </div>
  );
}
