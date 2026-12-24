import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./SignupForm";
import { Wordmark } from "@/app/SiteChrome";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Create your account — inkbook",
  description: "Set up your booking page in minutes.",
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/signup`,
  },
};

export default function SignupPage() {
  return (
    <main className="bg-paper min-h-screen flex flex-col">
      {/* Nav */}
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      {/* Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <p className="text-xs text-graphite mb-4">
            Step 1 of 6
          </p>
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Create your account.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            Your booking page will be live at ink-book.com/you — takes about 60 seconds.
          </p>

          <SignupForm />

          <p className="text-graphite text-xs mt-6 text-center">
            Already have an account?{" "}
            <Link href="/login" className="text-ink hover:opacity-70 transition-opacity">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
