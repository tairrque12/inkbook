"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { formatCityDisplay } from "@/lib/format-city";
import {
  POSTHOG_SAFE_SEARCH_CHIPS,
  captureArtistSearchFiltered,
} from "@/lib/posthog";
import type { DirectoryArtist } from "@/lib/directory";
import { SearchIcon } from "./icons";

const HERO_CHIPS = POSTHOG_SAFE_SEARCH_CHIPS;

function chipFilterKind(
  chip: (typeof HERO_CHIPS)[number]
): "city" | "style" {
  return chip.includes(",") ? "city" : "style";
}

/** Phone-sized versions of the photo, for the sources next.config lets us resize; others load as they are. */
function resized(src: string) {
  if (!/^\/(?!\/)|^https:\/\/wzufdoabgureypvkahwn\.supabase\.co\//.test(src)) return {};
  const { srcSet, sizes } = getImageProps({ src, alt: "", fill: true, sizes: "(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw" }).props;
  return { srcSet, sizes };
}

function artistMonogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

export function SearchArtists({
  showHeading = true,
  variant = "directory",
  artists,
}: {
  showHeading?: boolean;
  /** Already loaded on the server; without it the list is fetched. */
  artists?: DirectoryArtist[];
  /** `hero` = inline search + chips for Option C homepage. */
  variant?: "directory" | "hero";
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<DirectoryArtist[]>(artists ?? []);
  const [loading, setLoading] = useState(!artists);
  const inputRef = useRef<HTMLInputElement>(null);
  const isHero = variant === "hero";

  useEffect(() => {
    if (artists) return;
    fetch("/api/artists")
      .then((r) => r.json())
      .then((data: unknown) => {
        const artists = Array.isArray(data) ? (data as DirectoryArtist[]) : [];
        // Artists whose work you can see come first.
        setAll([...artists].sort((a, b) => Number(Boolean(b.thumbnail)) - Number(Boolean(a.thumbnail))));
      })
      .catch(() => setAll([]))
      .finally(() => setLoading(false));
  }, [artists]);

  const results = query.trim()
    ? all.filter((a) => {
        const q = query.toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q) ||
          a.styles.some((s) => s.toLowerCase().includes(q))
        );
      })
    : all;

  const showResults = !isHero || query.trim().length > 0;

  function applyChip(value: (typeof HERO_CHIPS)[number]) {
    setQuery(value);
    inputRef.current?.focus();
    // Non-PII chip metadata only — never forward free-text queries.
    const q = value.toLowerCase();
    const resultCount = all.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.styles.some((s) => s.toLowerCase().includes(q))
    ).length;
    captureArtistSearchFiltered({
      filter_key: "chip",
      filter_value: value,
      filter_kind: chipFilterKind(value),
      result_count: resultCount,
    });
  }

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    inputRef.current?.focus();
  }

  const searchField = isHero ? (
    <div className="grid gap-3">
      <form
        role="search"
        onSubmit={onSearchSubmit}
        className="flex items-center gap-2.5 bg-sheet border border-ink/25 rounded-md pl-3.5 pr-1.5 py-1.5 min-h-14"
      >
        <span className="text-graphite shrink-0" aria-hidden="true">
          <SearchIcon />
        </span>
        <input
          ref={inputRef}
          type="search"
          placeholder="Search Austin, fine line, Miguel..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-0 !bg-transparent !border-0 !p-0 !rounded-none text-ink placeholder:text-graphite text-sm sm:text-[15px] h-11 outline-none focus:!border-transparent"
          aria-label="Search artists"
        />
        <button
          type="submit"
          className="shrink-0 inline-flex items-center justify-center min-h-11 min-w-11 px-0 sm:px-4 rounded-md bg-stencil text-white font-bold text-sm hover:bg-stencil-deep transition-colors"
          aria-label="Search"
        >
          <span className="hidden sm:inline">Search</span>
          <span className="sm:hidden text-white" aria-hidden="true">
            <SearchIcon className="w-[18px] h-[18px]" />
          </span>
        </button>
      </form>

      <div
        className="flex gap-2 flex-nowrap overflow-x-auto -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap scrollbar-none"
        aria-label="Filter by city or style"
        style={{ scrollbarWidth: "none" }}
      >
        {HERO_CHIPS.map((chip) => {
          const active = query.trim().toLowerCase() === chip.toLowerCase();
          return (
            <button
              key={chip}
              type="button"
              onClick={() => applyChip(chip)}
              className={`inline-flex items-center min-h-11 px-3.5 rounded-md border text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-stencil border-stencil text-white font-bold"
                  : "border-ink/25 text-ink bg-transparent hover:border-stencil/60"
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>
    </div>
  ) : (
    <div className="relative mb-10 max-w-[620px]">
      <input
        ref={inputRef}
        type="text"
        placeholder="Search by name, city, or style…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full bg-sheet border border-line text-ink placeholder:text-graphite px-5 py-4 text-sm focus:border-stencil/40 outline-none transition-colors rounded-md"
        aria-label="Search artists"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-graphite hover:text-ink transition-colors text-xs min-h-11 min-w-11 flex items-center justify-center"
          aria-label="Clear search"
        >
          ✕
        </button>
      )}
    </div>
  );

  const resultsBlock = showResults ? (
    loading ? (
      <div className={isHero ? "mt-4" : ""}>
        <p className={isHero ? "text-graphite text-sm" : "sr-only"}>Loading artists…</p>
        {!isHero && (
          // Same shape as the results, so nothing jumps when they arrive.
          <div aria-hidden className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <div key={n} className="pb-[88px]">
                <div className="aspect-[4/5] w-full rounded-md bg-sheet/40" />
              </div>
            ))}
          </div>
        )}
      </div>
    ) : results.length === 0 ? (
      <p className={`text-graphite text-sm ${isHero ? "mt-4" : ""}`}>
        No artists found{query ? ` for "${query}"` : ""}.
      </p>
    ) : (
      <ul
        className={isHero ? "mt-4 flex flex-col gap-2" : "grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"}
        role="list"
      >
        {results.map((artist, i) => (
          <li key={artist.slug}>
            <Link
              href={`/${artist.slug}`}
              className={`group ${isHero ? "flex items-center gap-4 rounded-md border border-line bg-sheet p-3 hover:border-stencil" : "block"}`}
            >
              <span
                className={`relative block shrink-0 overflow-hidden rounded-md bg-sheet ${isHero ? "h-16 w-16" : "aspect-[4/5] w-full"}`}
              >
                {artist.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the photo can live on any host
                  <img
                    loading={i > 0 ? "lazy" : undefined}
                    {...resized(artist.thumbnail)}
                    src={artist.thumbnail}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`flex h-full w-full items-center justify-center font-display font-semibold leading-[0.92] text-stencil ${isHero ? "text-4xl" : "text-[11rem]"}`}
                  >
                    {artistMonogram(artist.name)}
                  </span>
                )}
              </span>
              <span className={`block min-w-0 ${isHero ? "" : "mt-3"}`}>
                <span
                  className={`block truncate font-semibold text-ink group-hover:text-stencil ${isHero ? "text-base" : "text-xl"}`}
                >
                  {artist.name}
                </span>
                <span className="mt-0.5 block truncate text-[15px] text-graphite">
                  {formatCityDisplay(artist.location)}
                </span>
                {artist.styles.length > 0 && (
                  <span className="mt-0.5 block truncate text-[15px] text-graphite">
                    {artist.styles.slice(0, 3).join(", ")}
                  </span>
                )}
                {!artist.thumbnail && <span className="mt-1 block text-sm text-graphite">Portfolio coming soon</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )
  ) : null;

  if (isHero) {
    return (
      <div>
        {searchField}
        {resultsBlock}
      </div>
    );
  }

  const content = (
    <>
      {showHeading && (
        <>
          <h1 className="mb-8 font-display text-[clamp(4.6rem,19vw,17rem)] leading-[0.92] text-ink">
            Find your artist
          </h1>
        </>
      )}

      {searchField}
      {resultsBlock}
    </>
  );

  if (!showHeading) {
    return <div className="mt-10">{content}</div>;
  }

  return (
    <section className="mx-auto max-w-[1320px] px-4 pb-24 pt-10 sm:px-8 lg:pt-16">
      {content}
    </section>
  );
}
