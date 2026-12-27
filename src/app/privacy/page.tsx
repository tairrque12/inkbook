import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "../SiteChrome";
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
    <div className="min-h-screen">
      <SiteHeader />
      <main>

      <article className="mx-auto max-w-2xl px-4 sm:px-8 py-12 lg:py-16">
        <h1 className="mb-4 font-display text-7xl sm:text-8xl font-semibold leading-[0.92] text-ink">
          Privacy
        </h1>
        <p className="text-graphite text-sm mb-10">
          Last updated: December 27, 2026
        </p>

        <div className="space-y-8 text-[15px] leading-relaxed text-ink/90">
          <section>
            <h2 className="text-lg font-semibold text-ink mb-2">
              Product analytics
            </h2>
            <p>
              On public pages and artist setup we use PostHog for product analytics, heatmaps, and
              session replays so we can understand how people use inkbook and
              improve booking flows. Analytics runs only when configured in the
              production environment.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink mb-2">
              What we exclude
            </h2>
            <p>
              PostHog does not load or capture on private admin, welcome, or
              request pages. On the artist dashboard it counts actions, such as
              saving open dates, but never records the screen or the text
              clicked, because clients&apos; details are shown there. Session
              replay also stays off on login and signup pages (password forms). If you navigate from a public
              page into an excluded area, capturing and session recording stop.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink mb-2">
              Session replays &amp; inputs
            </h2>
            <p>
              When session recording is enabled, form inputs, and the places on
              the page that repeat them, are masked so typed values are not
              stored in clear text in replays.
              Login and signup never enable session replay.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink mb-2">
              We do not sell your data
            </h2>
            <p>
              We do not sell personal data. Analytics is used to operate and
              improve inkbook, not for resale.
            </p>
          </section>
        </div>

        <p className="mt-12 text-sm text-graphite">
          Questions? Reach us through the contact options on{" "}
          <Link
            href="/tattoo-booking-software"
            className="text-stencil hover:text-stencil-deep transition-colors"
          >
            the artist product page
          </Link>
          .
        </p>
      </article>
      </main>
      <SiteFooter />
    </div>
  );
}
