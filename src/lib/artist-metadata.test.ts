import { describe, it, expect } from "vitest";
import { buildArtistMetadata } from "./artist-metadata";
import type { ArtistProfile } from "./mock-artists";
import { CANONICAL_ORIGIN } from "./seo";

const miguelLike: ArtistProfile = {
  slug: "miguel",
  name: "Miguel",
  location: "Austin, TX",
  bio: "Specializing in realism tattooing with 7 years of experience. Every piece is drawn custom — no flash, no templates.",
  styles: ["Realism", "Portrait", "Black & Grey"],
  instagram: "https://www.instagram.com/miguel_tattoos/",
  portfolio: [
    {
      id: "p1",
      title: "Realism Piece",
      imageUrl: "/portfolio/MiguelTat1.JPEG",
    },
  ],
};

const dbArtist: ArtistProfile = {
  slug: "ada-ink",
  name: "Ada Ink",
  location: "los angeles, ca",
  bio: "Fine line specialist in LA.",
  styles: ["Fine Line", "Minimal"],
  instagram: "",
  portfolio: [
    {
      id: "db-0",
      imageUrl: "https://cdn.example.com/artists/ada/hero.jpg",
    },
  ],
};

describe("buildArtistMetadata", () => {
  it("builds title, description, canonical, and openGraph for mock artist (miguel)", () => {
    const meta = buildArtistMetadata(miguelLike);

    expect(meta.title).toBe("Miguel — Austin, TX Tattoo Artist | InkBook");
    expect(meta.description).toMatch(/realism tattooing/i);
    expect(meta.alternates?.canonical).toBe(`${CANONICAL_ORIGIN}/miguel`);
    expect(new URL(String(meta.alternates?.canonical)).origin).toBe(
      "https://www.ink-book.com"
    );
    expect(meta.openGraph).toMatchObject({
      title: "Miguel — Austin, TX Tattoo Artist | InkBook",
      type: "profile",
      url: `${CANONICAL_ORIGIN}/miguel`,
    });
    expect(meta.openGraph?.images).toEqual([
      { url: "/portfolio/MiguelTat1.JPEG" },
    ]);
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", images: ["/portfolio/MiguelTat1.JPEG"] });
  });

  it("builds metadata for a DB-shaped artist with absolute hero image", () => {
    const meta = buildArtistMetadata(dbArtist);

    expect(meta.title).toBe("Ada Ink — Los Angeles, CA Tattoo Artist | InkBook");
    expect(meta.description).toMatch(/Fine line specialist/i);
    expect(meta.openGraph).toMatchObject({
      title: "Ada Ink — Los Angeles, CA Tattoo Artist | InkBook",
      type: "profile",
      images: [{ url: "https://cdn.example.com/artists/ada/hero.jpg" }],
    });
  });

  it("returns safe website fallback for unknown slug without throwing", () => {
    const meta = buildArtistMetadata(undefined);

    expect(meta.title).toBe("Artist not found | InkBook");
    expect(meta.description).toMatch(/inkbook/i);
    expect(meta.openGraph).toMatchObject({
      title: "Artist not found | InkBook",
      type: "website",
    });
    expect(meta.openGraph?.images).toBeUndefined();
  });

  it("omits city from title when location is empty", () => {
    const meta = buildArtistMetadata({
      ...miguelLike,
      location: "",
      portfolio: [],
    });
    expect(meta.title).toBe("Miguel — Tattoo Artist | InkBook");
    // No photo of their own yet, so the InkBook card is shared instead.
    expect(meta.openGraph?.images).toMatchObject([{ url: "/og.png" }]);
  });

  it("keeps an artist with no work out of search until their first piece", () => {
    expect(buildArtistMetadata({ ...miguelLike, portfolio: [] }).robots).toEqual({ index: false, follow: true });
    expect(buildArtistMetadata(miguelLike).robots).toBeUndefined();
  });

  it("falls back description to styles/city when bio is empty", () => {
    const meta = buildArtistMetadata({
      ...dbArtist,
      bio: "",
      portfolio: [],
    });
    expect(meta.description).toMatch(/Fine Line/);
    expect(meta.description).toMatch(/Los Angeles, CA/);
  });
});
