import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon } from "../icons";
import { UserNav } from "../UserNav";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import {
  buildTattooBookingSoftwareJsonLd,
  serializeJsonLd,
  TATTOO_BOOKING_SOFTWARE_FAQS,
} from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Free Tattoo Booking Software — Stop Booking in Instagram DMs | InkBook",
  description:
    "Free tattoo booking software for artists. Replace Instagram DMs with a dark-gallery booking page: transparent pricing, live open dates, and client briefs — no app required.",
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
    desc: "Up to three reference photos and a brief in one request. No client account. No payment until you approve.",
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

export default function TattooBookingSoftwarePage() {
  const jsonLd = serializeJsonLd(buildTattooBookingSoftwareJsonLd());

  return (
    <main className="bg-canvas min-h-screen text-bone">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <SiteHeader />

      {/* Hero */}
      <section className="px-5 sm:px-8 pt-14 md:pt-20 pb-16 md:pb-20 border-b border-bone/10">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-[10px] tracking-[0.35em] uppercase text-stone mb-5">
            Free tattoo booking software
          </p>
          <h1 className="font-display text-4xl sm:text-5xl md:text-[3.25rem] leading-[1.1] text-bone text-balance mb-5">
            Stop booking tattoos in{" "}
            <span className="italic text-champagne">Instagram DMs.</span>
          </h1>
          <p className="text-stone text-base md:text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
            InkBook gives tattoo artists a dark-gallery booking page on
            ink-book.com — transparent pricing, live open dates, and client
            briefs in one place.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex min-h-11 items-center justify-center gap-2 px-7 bg-champagne text-canvas text-xs tracking-widest uppercase font-semibold hover:bg-champagne-hover transition-colors rounded-sm"
            >
              Claim your free ink-book.com link
              <ArrowIcon className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/miguel"
              className="inline-flex min-h-11 items-center justify-center px-7 border border-bone/10 text-bone text-xs tracking-widest uppercase hover:border-champagne/40 hover:text-champagne transition-colors rounded-sm"
            >
              See live example
            </Link>
          </div>
        </div>
      </section>

      {/* 3-step booking */}
      <section className="px-5 sm:px-8 py-16 md:py-20 border-b border-bone/10">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-3 text-balance">
            How a client books —{" "}
            <span className="italic text-champagne">without endless DMs</span>
          </h2>
          <p className="text-stone text-sm mb-12 max-w-2xl">
            Three steps on your public page. You stay in control of approvals
            and deposits.
          </p>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BOOKING_STEPS.map((step) => (
              <li
                key={step.num}
                className="border border-bone/10 bg-elevated p-6 rounded-sm"
              >
                <p className="text-[10px] tracking-[0.35em] uppercase text-champagne mb-4">
                  {step.num}
                </p>
                <h3 className="font-display text-xl text-bone mb-3">
                  {step.title}
                </h3>
                <p className="text-stone text-sm leading-relaxed">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Comparison */}
      <section className="px-5 sm:px-8 py-16 md:py-20 border-b border-bone/10">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-3 text-balance">
            Instagram DMs / Linktree{" "}
            <span className="italic text-champagne">vs. InkBook</span>
          </h2>
          <p className="text-stone text-sm mb-10 max-w-2xl">
            Real workflow differences — no invented stats.
          </p>

          <div className="overflow-x-auto border border-bone/10 rounded-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-elevated">
                <tr className="border-b border-bone/10">
                  <th className="px-4 py-3 font-medium text-stone">Workflow</th>
                  <th className="px-4 py-3 font-medium text-stone">
                    DMs / Linktree
                  </th>
                  <th className="px-4 py-3 font-medium text-champagne">
                    InkBook
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-bone/10 last:border-0"
                  >
                    <th
                      scope="row"
                      className="px-4 py-4 font-medium text-bone align-top"
                    >
                      {row.label}
                    </th>
                    <td className="px-4 py-4 text-stone align-top">
                      {row.elsewhere}
                    </td>
                    <td className="px-4 py-4 text-bone align-top">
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
      <section className="px-5 sm:px-8 py-16 md:py-20 border-b border-bone/10">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-10">
            Questions artists ask
          </h2>
          <dl className="flex flex-col gap-8">
            {TATTOO_BOOKING_SOFTWARE_FAQS.map((faq) => (
              <div key={faq.question} className="border-b border-bone/10 pb-8 last:border-0">
                <dt className="font-display text-xl text-bone mb-3">
                  {faq.question}
                </dt>
                <dd className="text-stone text-sm leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="px-5 sm:px-8 py-16 md:py-20">
        <div className="max-w-3xl mx-auto border border-champagne/40 bg-elevated px-6 py-12 sm:px-10 sm:py-14 text-center rounded-sm">
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-8 text-balance">
            Ready for a booking page that{" "}
            <span className="italic text-champagne">isn&apos;t a DM thread?</span>
          </h2>
          <Link
            href="/signup"
            className="inline-flex min-h-11 items-center justify-center gap-2 px-8 bg-champagne text-canvas text-xs tracking-widest uppercase font-semibold hover:bg-champagne-hover transition-colors rounded-sm"
          >
            Claim your free ink-book.com link
            <ArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      <footer className="px-5 sm:px-8 py-10 border-t border-bone/10">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <Link
            href="/"
            className="font-display text-bone text-lg hover:text-champagne transition-colors"
          >
            inkbook
          </Link>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link
              href="/miguel"
              className="text-bone hover:text-champagne transition-colors inline-flex items-center min-h-11"
            >
              Live example
            </Link>
            <Link
              href="/signup"
              className="text-bone hover:text-champagne transition-colors inline-flex items-center min-h-11"
            >
              Sign up
            </Link>
            <Link
              href="/privacy"
              className="text-bone hover:text-champagne transition-colors inline-flex items-center min-h-11"
            >
              Privacy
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
