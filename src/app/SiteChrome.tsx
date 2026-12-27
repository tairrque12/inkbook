import Link from "next/link";
import { UserNav } from "./UserNav";

export function Wordmark({ className = "text-[27px]" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex min-h-11 min-w-11 items-center font-extrabold leading-none tracking-[-0.03em] text-ink transition-colors hover:text-stencil ${className}`}
    >
      inkbook
    </Link>
  );
}

export function SiteHeader() {
  const link =
    "inline-flex min-h-11 items-center justify-center whitespace-nowrap px-2 text-sm max-[374px]:px-1 max-[374px]:text-[13px] font-medium text-ink transition-colors hover:text-stencil sm:px-3 sm:text-[15px]";
  return (
    <header className="border-b-2 border-ink">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-2 px-4 sm:px-8"
      >
        <Wordmark />
        <div className="flex shrink-0 items-center sm:gap-2">
          <Link href="/artists" className={link}>
            Find artists
          </Link>
          <Link href="/tattoo-booking-software" className={link}>
            For artists
          </Link>
          <UserNav />
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const link = "inline-flex min-h-11 items-center text-sm text-ink transition-colors hover:text-stencil";
  return (
    <footer className="border-t-2 border-ink px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[1256px] flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <div>
          <Wordmark />
          <p className="text-sm text-graphite">Booking pages for tattoo artists.</p>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <Link href="/artists" className={link}>
            Find artists
          </Link>
          <Link href="/tattoo-booking-software" className={link}>
            For artists
          </Link>
          <Link href="/pricing" className={link}>
            Pricing
          </Link>
          <Link href="/compare" className={link}>
            Compare
          </Link>
          <Link href="/login" className={link}>
            Sign in
          </Link>
          <Link href="/privacy" className={link}>
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}
