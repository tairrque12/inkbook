import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";
import { Wordmark } from "@/app/SiteChrome";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sign in — inkbook",
  // Utility auth page: keep a self-canonical, but stay out of the index.
  // /signup is the sitemap conversion URL; /login is omitted from sitemap.xml.
  robots: { index: false, follow: true },
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/login`,
  },
};

export default function LoginPage() {
  return (
    <main className="bg-paper min-h-screen flex flex-col">
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <p className="text-xs text-graphite mb-4">
            Welcome back
          </p>
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Sign in to your account.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            You&apos;ll be taken straight to your booking page.
          </p>

          <LoginForm />
        </div>
      </div>
    </main>
  );
}
