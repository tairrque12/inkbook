import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { buildHomepageJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { SiteFooter, SiteHeader } from "../SiteChrome";

export const metadata = pageMetadata({
  title: "Pricing: $0 for Tattoo Artists and Clients | InkBook",
  description:
    "Everything InkBook does today is free for tattoo artists, and clients pay InkBook nothing. Deposits go straight to the artist through their own Stripe, Square or Cash App link.",
  path: "/pricing",
});

const FREE = [
  "Your own page at ink-book.com/yourname",
  "Portfolio of up to 15 photos",
  "Requests with the idea, body map, size, photos and date",
  "Up to four session price ranges",
  "A live calendar of your open days",
  "An offer with your price, date and deposit",
  "Messages with each client in one place",
  "An email when a request comes in",
];

const DEPOSIT = [
  ["The client sends a request.", "They pay nothing and don’t make an account."],
  ["You approve it.", "You reply with a price, a day and a deposit if you want one, or you say no."],
  ["You get paid directly.", "The client uses your own Stripe, Square or Cash App link. InkBook never holds the money and takes no cut."],
];

export default function PricingPage() {
  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildHomepageJsonLd()) }} />
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-[1320px] gap-10 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-20 lg:pb-28 lg:pt-16">
          <div>
            <h1 className="text-[26px] font-extrabold leading-tight lg:text-[34px]">What InkBook costs tattoo artists</h1>
            <p className="mt-4 font-display text-[clamp(11rem,34vw,28rem)] leading-[1.02] text-sun">$0</p>
            <p className="mt-4 max-w-[34ch] text-xl font-semibold leading-snug">
              No monthly fee, no card on file, no cut of your work. Clients pay InkBook $0 too.
            </p>
            <Link href="/signup" className="btn btn-primary mt-7 min-h-[60px] px-5 text-lg sm:px-8">
              Claim your free ink-book.com link
            </Link>
          </div>
          <div>
            <h2 className="mb-3 text-xl font-bold">Free, and staying free</h2>
            <ul className="border-t-2 border-ink">
              {FREE.map((item) => (
                <li key={item} className="border-b border-ink/25 py-3 text-lg font-medium">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-ink text-white">
          <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 lg:py-28">
            <h2 className="font-display text-[clamp(3.6rem,9vw,8rem)] leading-[0.88] text-sun">How deposits work</h2>
            <ol className="mt-10 grid gap-8 lg:grid-cols-3 lg:gap-12">
              {DEPOSIT.map(([title, text]) => (
                <li key={title} className="border-t-2 border-white/30 pt-5">
                  <h3 className="text-2xl font-bold">{title}</h3>
                  <p className="mt-2 text-lg leading-relaxed text-white/85">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-sun">
          <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:py-24">
            <h2 className="font-display text-[clamp(3.4rem,8vw,7rem)] leading-[0.88]">Is there a paid plan?</h2>
            <div className="max-w-[52ch] text-lg leading-relaxed">
              <p>
                Not today. There is nothing to buy. We plan to offer an optional Pro plan at $19 a month later, with extras
                on top. Nothing on the free list above will move behind it.
              </p>
              <Link href="/compare" className="mt-5 inline-flex min-h-11 items-center font-bold underline underline-offset-4">
                Compare InkBook with other booking tools
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
