import { listDirectoryArtists } from "@/lib/directory";
import { pageMetadata } from "@/lib/seo";
import { buildDirectoryJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { SearchArtists } from "../SearchArtists";
import { SiteFooter, SiteHeader } from "../SiteChrome";

export const metadata = pageMetadata({
  title: "Find a Tattoo Artist and Book Online | InkBook",
  description:
    "See tattoo artists' work, styles, price ranges and open days, then send a request. No account needed, and nothing to pay until the artist approves.",
  path: "/artists",
});

// A new artist shows up as soon as their first photo does.
export const dynamic = "force-dynamic";

export default async function ArtistsDirectoryPage() {
  const artists = await listDirectoryArtists();
  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildDirectoryJsonLd(artists)) }} />
      <SiteHeader />
      <main>
        <SearchArtists artists={artists} />
      </main>
      <SiteFooter />
    </div>
  );
}
