import type { Metadata } from "next";
import Link from "next/link";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Privacy — inkbook",
  description:
    "How inkbook uses analytics, heatmaps, and session replays — and what we never capture.",
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/privacy`,
  },
};

export default function PrivacyPage() {
  return (
    <main className="bg-canvas text-bone min-h-screen">
      <nav className="flex items-center justify-between px-5 lg:px-16 py-5 border-b border-hairline">
        <Link
          href="/"
          className="font-display text-[22px] text-bone hover:text-champagne transition-colors"
        >
          ink<span className="text-champagne font-medium">book</span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center min-h-11 text-sm text-stone hover:text-champagne transition-colors"
        >
          Home
        </Link>
      </nav>

      <article className="max-w-2xl mx-auto px-5 lg:px-0 py-12 lg:py-16">
        <h1 className="font-display text-3xl md:text-4xl text-bone mb-3">
          Privacy
        </h1>
        <p className="text-stone text-sm mb-10">
          Last updated: December 21, 2026
        </p>

        <div className="space-y-8 text-[15px] leading-relaxed text-bone/90">
          <section>
            <h2 className="text-lg font-semibold text-bone mb-2">
              Product analytics
            </h2>
            <p>
              On public pages we use PostHog for product analytics, heatmaps, and
              session replays so we can understand how people use inkbook and
              improve booking flows. Analytics runs only when configured in the
              production environment.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-bone mb-2">
              What we exclude
            </h2>
            <p>
              PostHog does not load or capture on private admin, dashboard,
              onboarding, or welcome routes. Session replay stays off on login
              and signup pages (password forms). If you navigate from a public
              page into an excluded area, capturing and session recording stop.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-bone mb-2">
              Session replays &amp; inputs
            </h2>
            <p>
              When session recording is enabled on public pages, form inputs are
              masked so typed values are not stored in clear text in replays.
              Login and signup never enable session replay.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-bone mb-2">
              We do not sell your data
            </h2>
            <p>
              We do not sell personal data. Analytics is used to operate and
              improve inkbook, not for resale.
            </p>
          </section>
        </div>

        <p className="mt-12 text-sm text-stone">
          Questions? Reach us through the contact options on{" "}
          <Link
            href="/tattoo-booking-software"
            className="text-champagne hover:text-champagne-hover transition-colors"
          >
            the artist product page
          </Link>
          .
        </p>
      </article>
    </main>
  );
}
