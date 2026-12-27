import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./SignupForm";
import { Wordmark } from "@/app/SiteChrome";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Claim your booking page | InkBook",
  description: "Set up your tattoo booking page on ink-book.com.",
  robots: { index: false, follow: true },
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/signup`,
  },
};

export default function SignupPage() {
  return (
    <main className="min-h-screen">
      <nav className="border-b-2 border-ink">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-4 sm:px-8">
          <Wordmark />
          <Link href="/login" className="btn btn-quiet -mr-3">
            Sign in
          </Link>
        </div>
      </nav>
      <div className="mx-auto max-w-[1320px] px-4 pb-20 pt-7 sm:px-8 lg:pt-14">
        <SignupForm />
        <p className="mt-10 text-[15px]">
          What’s free and what isn’t:{" "}
          <Link href="/pricing" className="font-semibold underline underline-offset-4">
            see pricing
          </Link>
        </p>
      </div>
    </main>
  );
}
