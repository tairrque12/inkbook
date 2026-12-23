import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "./CopyButton";
import { Wordmark } from "@/app/SiteChrome";

export const metadata: Metadata = {
  title: "You're in — inkbook",
};

export default async function WelcomePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const bookingUrl = `${process.env.NEXT_PUBLIC_BASE_URL ?? "https://ink-book.com"}/${slug}`;

  return (
    <main className="bg-paper min-h-screen flex flex-col">
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <span className="text-stencil text-4xl leading-none block mb-6">✓</span>

          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-4">
            You&apos;re live.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            Your booking page is ready. Share your link and clients can start requesting consultations today.
          </p>

          {/* URL display */}
          <div className="border border-line p-5 mb-8">
            <p className="text-xs text-graphite mb-2">
              Your booking link
            </p>
            <p className="text-ink text-lg break-all">
              {bookingUrl.replace(/^https?:\/\//, "")}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href={`/${slug}`}
              className="btn btn-primary"
            >
              See my page
            </Link>
            <CopyButton url={bookingUrl} />
          </div>
        </div>
      </div>
    </main>
  );
}
