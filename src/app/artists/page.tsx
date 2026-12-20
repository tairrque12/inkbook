import type { Metadata } from "next";
import Link from "next/link";
import { SearchArtists } from "../SearchArtists";
import { UserNav } from "../UserNav";

export const metadata: Metadata = {
  title: "Find tattoo artists — inkbook",
  description: "Browse tattoo artists on ink-book and book a consultation.",
};

export default function ArtistsDirectoryPage() {
  return (
    <main className="bg-black min-h-screen">
      <nav className="flex items-center justify-between px-6 py-5 border-b border-border">
        <Link
          href="/"
          className="text-cream font-semibold tracking-widest text-sm uppercase hover:opacity-70 transition-opacity"
        >
          inkbook
        </Link>
        <UserNav />
      </nav>
      <SearchArtists />
    </main>
  );
}
