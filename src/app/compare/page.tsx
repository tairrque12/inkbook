import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { buildHomepageJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { SiteFooter, SiteHeader } from "../SiteChrome";

export const metadata = pageMetadata({
  title: "InkBook vs Venue, Porter, DaySmart Body Art and Square | Tattoo Booking Compared",
  description:
    "An honest comparison of tattoo booking platforms: how a client's request starts, who handles deposits, and what InkBook doesn't do yet.",
  path: "/compare",
});

const INKBOOK: [string, boolean, string][] = [
  ["Start from a piece in the portfolio", true, "Clients point at work they like and say what to change."],
  ["Interactive body map", true, "They tap the spot, front or back."],
  ["Size against a phone", true, "A ruler drawn next to a phone and a bank card."],
  ["Open days, months ahead", true, "Clients only see days the artist marked open."],
  ["Session price ranges up front", true, "The artist still sets the final price."],
  ["Artist approves every booking", true, "A request never books itself."],
  ["Client accounts", false, "Not needed. Clients get a private page for their request."],
  ["In-app deposits", false, "Artists send their own Stripe, Square or Cash App link after approving."],
  ["Consent and waiver forms", false, "Keep using your own."],
  ["Text message reminders", false, "Updates go by email."],
];

/** From each company's own public pages. Anything we could not confirm there is left out. */
const OTHERS = [
  {
    name: "Venue",
    starts: "A tattoo request form with references, placement and size. The artist approves or declines it.",
    also: "Takes deposits and payments in the app.",
    pick: "you want payments and requests handled in one app.",
    source: "https://www.venue.ink/tattoo-booking-forms",
  },
  {
    name: "Porter",
    starts: "A custom form with placement, size, style, budget and references. The artist approves it and sets a deposit.",
    also: "Text reminders, with digital waivers on higher plans. Paid monthly plans.",
    pick: "you want deposits, waivers and reminders built in and are happy to pay monthly.",
    source: "https://www.getporter.io/for-artists",
  },
  {
    name: "DaySmart Body Art",
    starts: "Clients request or book an appointment online, and the studio accepts it before it goes on the books.",
    also: "Studio management, with online deposits and digital forms on some plans. Paid monthly plans.",
    pick: "you run a studio and need staff, forms and front-desk tools.",
    source: "https://www.daysmart.com/bodyart/features/",
  },
  {
    name: "Square Appointments",
    starts: "A general booking site for many trades. Clients book online with the artist they prefer or whoever is free.",
    also: "Card payments, plus automatic confirmations and reminders. Free and paid plans.",
    pick: "you sell fixed services and already take payments with Square.",
    source: "https://squareup.com/us/en/beauty/tattoo-and-piercing",
  },
];

export default function ComparePage() {
  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildHomepageJsonLd()) }} />
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-[1320px] px-4 pb-14 pt-10 sm:px-8 lg:pb-20 lg:pt-16">
          <h1 className="max-w-[12ch] font-display text-[clamp(4.4rem,13vw,12rem)] leading-[0.86]">Tattoo booking platforms, compared</h1>
          <p className="mt-7 max-w-[54ch] text-xl font-medium leading-snug">
            InkBook is for custom work: a free page where clients show you the piece, the spot, the size and the day. It
            doesn’t do everything. Here’s what it does, what it doesn’t, and when another tool is the better pick.
          </p>
        </section>

        <section className="bg-sheet">
          <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-8 lg:py-24">
            <h2 className="mb-8 font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.88]">What InkBook does</h2>
            <table className="w-full border-t-2 border-ink text-left text-lg">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Included</th>
                </tr>
              </thead>
              <tbody>
                {INKBOOK.map(([label, has, note]) => (
                  <tr key={label} className="border-b border-ink/25 align-top">
                    <th scope="row" className="py-4 pr-4 font-bold lg:w-[42%]">
                      {label}
                      <span className="mt-0.5 block text-base font-medium text-graphite lg:hidden">{note}</span>
                    </th>
                    <td className="py-4 text-right font-bold lg:w-[110px] lg:text-left">
                      <span className={has ? "bg-sun px-2.5 py-1" : "px-2.5 py-1"}>{has ? "Yes" : "No"}</span>
                    </td>
                    <td className="hidden py-4 lg:table-cell">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-8 lg:py-24">
          <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.88]">The other options</h2>
          <ul className="mt-8">
            {OTHERS.map((other) => (
              <li key={other.name} className="grid gap-4 border-t-2 border-ink py-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16 lg:py-10">
                <h3 className="font-display text-[clamp(2.8rem,5vw,4.6rem)] leading-[0.9]">{other.name}</h3>
                <div className="max-w-[60ch] text-lg leading-relaxed">
                  <p>{other.starts}</p>
                  <p className="mt-2">{other.also}</p>
                  <p className="mt-4 font-bold">Pick it if {other.pick}</p>
                  <a href={other.source} rel="noopener nofollow" target="_blank" className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4">
                    See {other.name}’s own page
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t-2 border-ink pt-5 text-[15px]">
            Based on each company’s public pages in December 2026. Products change, so check with them before you choose.
            Names belong to their owners, and none of them is connected to InkBook.
          </p>
        </section>

        <section className="bg-sun">
          <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 lg:py-24">
            <h2 className="max-w-[14ch] font-display text-[clamp(3.8rem,10vw,9rem)] leading-[0.86]">Pick InkBook if your work is custom.</h2>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="btn min-h-[60px] bg-ink px-5 text-lg sm:px-8 text-white hover:bg-sheet hover:text-ink">
                Claim your free ink-book.com link
              </Link>
              <Link href="/miguel" className="btn btn-line min-h-[60px] px-5 text-lg sm:px-8">
                Try Miguel’s live page
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
