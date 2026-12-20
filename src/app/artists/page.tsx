import type { Metadata } from "next";
import Link from "next/link";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import { SearchArtists } from "../SearchArtists";
import { UserNav } from "../UserNav";

export const metadata: Metadata = {
  title: "Find tattoo artists — inkbook",
  description: "Browse tattoo artists on ink-book and book a consultation.",
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/artists`,
  },
};

export default function ArtistsDirectoryPage() {
  return (
    <main className="bg-canvas min-h-screen">
      <nav className="flex items-center justify-between px-5 sm:px-8 py-4 md:py-5 border-b border-hairline max-w-6xl mx-auto w-full">
        <Link
          href="/"
          className="font-display text-bone text-xl tracking-tight hover:text-champagne transition-colors"
        >
          inkbook
        </Link>
        <UserNav />
      </nav>
      <SearchArtists />
    </main>
  );
}
