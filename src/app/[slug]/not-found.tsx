import Link from "next/link";
import { SiteFooter, SiteHeader } from "../SiteChrome";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-20 sm:px-8 sm:py-32">
        <h1 className="font-display text-[clamp(2.6rem,8vw,7rem)] font-semibold leading-[0.88]">Artist not found</h1>
        <p className="mt-5 max-w-[44ch] text-lg text-graphite">
          Nobody has this page. Check the spelling, or see who&apos;s taking bookings.
        </p>
        <Link href="/artists" className="btn btn-primary mt-8">
          Find an artist
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
