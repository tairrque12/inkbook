import type { Metadata } from "next";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import { SearchArtists } from "../SearchArtists";
import { SiteFooter, SiteHeader } from "../SiteChrome";

export const metadata: Metadata = {
  title: "Find tattoo artists — inkbook",
  description: "Browse tattoo artists on ink-book and book a consultation.",
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/artists`,
  },
};

export default function ArtistsDirectoryPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <SearchArtists />
      </main>
      <SiteFooter />
    </div>
  );
}
