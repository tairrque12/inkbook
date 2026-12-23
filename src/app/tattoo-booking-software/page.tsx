import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon } from "../icons";
import { SiteFooter, SiteHeader } from "../SiteChrome";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import {
  buildTattooBookingSoftwareJsonLd,
  serializeJsonLd,
  TATTOO_BOOKING_SOFTWARE_FAQS,
} from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Free Tattoo Booking Software — Stop Booking in Instagram DMs | InkBook",
  description:
    "Free tattoo booking software for artists. Replace Instagram DMs with a booking page: transparent pricing, live open dates, and client briefs — no app required.",
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/tattoo-booking-software`,
  },
  openGraph: {
    title: "Free Tattoo Booking Software — InkBook",
    description:
      "Stop booking tattoos in Instagram DMs. Claim a free ink-book.com link with live calendar, pricing, and portfolio.",
    url: `${CANONICAL_ORIGIN}/tattoo-booking-software`,
    type: "website",
    siteName: "InkBook",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Tattoo Booking Software — InkBook",
    description:
      "Stop booking tattoos in Instagram DMs. Claim a free ink-book.com link with live calendar, pricing, and portfolio.",
  },
};

const BOOKING_STEPS = [
  {
    num: "01",
    title: "Scope & Estimate",
    desc: "Clients pick placement and a session tier with a transparent price range before they message you.",
  },
  {
    num: "02",
    title: "Live Open Dates",
    desc: "They choose from your synced multi-month calendar or request flexible dates — no back-and-forth DMs.",
  },
  {
    num: "03",
    title: "Idea, Refs & Details",
    desc: "Up to three reference photos and a brief in one request. No client account. No payment until they accept your offer.",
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
    label: "Cost to start",
    elsewhere: "Paid link tools or unpaid DM time",
    inkbook: "Free hosted ink-book.com page",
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
      <section className="px-4 sm:px-8 pt-14 md:pt-20 pb-16 md:pb-20 ">
        <div className="mx-auto max-w-[1256px]">
          <h1 className="mb-6 font-display text-[clamp(2.4rem,7.4vw,6.8rem)] font-semibold leading-[0.88] text-ink">
            Stop booking tattoos in{" "}
            Instagram DMs.
          </h1>
          <p className="text-lg text-graphite mb-8 max-w-[52ch] leading-relaxed">
            InkBook gives tattoo artists a booking page on
            ink-book.com — transparent pricing, live open dates, and client
            briefs in one place.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/signup"
              className="btn btn-primary px-7"
            >
              Claim your free ink-book.com link
              <ArrowIcon className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/miguel"
              className="btn btn-line px-7"
            >
              See live example
            </Link>
          </div>
        </div>
      </section>

      {/* 3-step booking */}
      <section className="px-4 sm:px-8 py-16 md:py-20 border-b border-ink/10">
        <div className="mx-auto max-w-[1256px]">
          <h2 className="font-display text-[clamp(2rem,4.8vw,4.2rem)] font-semibold leading-[0.95] text-ink mb-3">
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
          <h2 className="font-display text-[clamp(2rem,4.8vw,4.2rem)] font-semibold leading-[0.95] text-ink mb-3">
            Instagram DMs / Linktree{" "}
            vs. InkBook
          </h2>
          <p className="text-[15px] text-graphite mb-10 max-w-2xl">
            Same client, same tattoo, two ways to get there.
          </p>

          <div className="overflow-x-auto border border-ink/10 rounded-md">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead className="bg-sheet">
                <tr className="border-b border-ink/10">
                  <th className="px-4 py-3 font-medium text-graphite">Workflow</th>
                  <th className="px-4 py-3 font-medium text-graphite">
                    DMs / Linktree
                  </th>
                  <th className="px-4 py-3 font-medium text-stencil">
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
                      className="px-4 py-4 font-medium text-ink align-top"
                    >
                      {row.label}
                    </th>
                    <td className="px-4 py-4 text-graphite align-top">
                      {row.elsewhere}
                    </td>
                    <td className="px-4 py-4 text-ink align-top">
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
          <h2 className="font-display text-[clamp(2rem,4.8vw,4.2rem)] font-semibold leading-[0.95] text-ink mb-10">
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
          <h2 className="font-display text-[clamp(2rem,4.8vw,4.2rem)] font-semibold leading-[0.95] text-ink mb-8">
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
