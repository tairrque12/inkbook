"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import { formatCityDisplay } from "@/lib/format-city";
import {
  POSTHOG_SAFE_SEARCH_CHIPS,
  captureArtistSearchFiltered,
} from "@/lib/posthog";
import { ArrowIcon, SearchIcon } from "./icons";

export interface DirectoryArtist {
  slug: string;
  name: string;
  location: string;
  styles: string[];
  bio: string;
  thumbnail?: string | null;
  portfolioCount?: number;
}

const HERO_CHIPS = POSTHOG_SAFE_SEARCH_CHIPS;

function chipFilterKind(
  chip: (typeof HERO_CHIPS)[number]
): "city" | "style" {
  return chip.includes(",") ? "city" : "style";
}

function artistMonogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

export function SearchArtists({
  showHeading = true,
  variant = "directory",
}: {
  showHeading?: boolean;
  /** `hero` = inline search + chips for Option C homepage. */
  variant?: "directory" | "hero";
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<DirectoryArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const isHero = variant === "hero";

  useEffect(() => {
    fetch("/api/artists")
      .then((r) => r.json())
      .then((data) => setAll(Array.isArray(data) ? data : []))
      .catch(() => setAll([]))
      .finally(() => setLoading(false));
  }, []);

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
        className="flex items-center gap-2.5 bg-elevated border border-stone/50 rounded-lg pl-3.5 pr-1.5 py-1.5 min-h-14"
      >
        <span className="text-stone shrink-0" aria-hidden="true">
          <SearchIcon />
        </span>
        <input
          ref={inputRef}
          type="search"
          placeholder="Search Austin, fine line, Miguel..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-0 !bg-transparent !border-0 !p-0 !rounded-none text-bone placeholder:text-stone text-sm sm:text-[15px] h-11 outline-none focus:!border-transparent"
          aria-label="Search artists"
        />
        <button
          type="submit"
          className="shrink-0 inline-flex items-center justify-center min-h-11 min-w-11 px-0 sm:px-4 rounded-[5px] bg-champagne text-canvas font-bold text-sm hover:bg-champagne-hover transition-colors"
          aria-label="Search"
        >
          <span className="hidden sm:inline">Search</span>
          <span className="sm:hidden text-canvas" aria-hidden="true">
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
              className={`inline-flex items-center min-h-11 px-3.5 rounded-full border text-[13px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-champagne border-champagne text-canvas font-bold"
                  : "border-stone/50 text-bone bg-transparent hover:border-champagne/60"
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>
    </div>
  ) : (
    <div className="relative mb-8">
      <input
        ref={inputRef}
        type="text"
        placeholder="Search by name, city, or style…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full bg-elevated border border-hairline text-bone placeholder:text-stone px-5 py-4 text-sm focus:border-champagne/40 outline-none transition-colors rounded-sm"
        aria-label="Search artists"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-stone hover:text-bone transition-colors text-xs min-h-11 min-w-11 flex items-center justify-center"
          aria-label="Clear search"
        >
          ✕
        </button>
      )}
    </div>
  );

  const resultsBlock = showResults ? (
    loading ? (
      <p className={`text-stone text-sm ${isHero ? "mt-4" : ""}`}>Loading artists…</p>
    ) : results.length === 0 ? (
      <p className={`text-stone text-sm ${isHero ? "mt-4" : ""}`}>
        No artists found{query ? ` for "${query}"` : ""}.
      </p>
    ) : (
      <ul className={`flex flex-col gap-3 ${isHero ? "mt-4" : ""}`} role="list">
        {results.map((artist) => {
          const hasThumb = Boolean(artist.thumbnail);
          return (
            <li key={artist.slug}>
              <Link
                href={`/${artist.slug}`}
                className="group flex items-center gap-4 bg-elevated border border-hairline p-3 sm:p-4 hover:border-champagne/40 transition-colors rounded-sm"
              >
                <div className="relative h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] shrink-0 overflow-hidden rounded-sm border border-hairline bg-canvas">
                  {hasThumb ? (
                    // eslint-disable-next-line @next/next/no-img-element -- arbitrary Supabase Storage URLs; avoid next.config remotePatterns
                    <img
                      src={artist.thumbnail!}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-elevated"
                      aria-hidden="true"
                    >
                      <span className="font-display text-2xl text-bone/90 leading-none">
                        {artistMonogram(artist.name)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-bone font-medium text-base truncate group-hover:text-champagne transition-colors">
                    {artist.name}
                  </p>
                  <p className="text-stone text-xs mt-0.5 truncate">
                    {formatCityDisplay(artist.location)}
                  </p>
                  {artist.styles.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {artist.styles.slice(0, 3).map((s) => (
                        <span
                          key={s}
                          className="text-[10px] tracking-wide text-champagne/90 uppercase"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                  {!hasThumb && (
                    <p className="text-stone text-xs mt-1.5">
                      Portfolio coming soon
                    </p>
                  )}
                </div>

                <span className="hidden sm:inline-flex items-center gap-1.5 text-stone text-xs shrink-0 group-hover:text-champagne transition-colors">
                  {hasThumb ? (
                    <>
                      View page
                      <ArrowIcon className="w-3 h-3" />
                    </>
                  ) : (
                    <span className="text-stone/80">Portfolio coming soon</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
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
          <p className="text-[10px] tracking-[0.35em] uppercase text-stone mb-3">
            — Artists
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-bone mb-10">
            Find your <span className="italic text-champagne">artist.</span>
          </h2>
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
    <section className="py-20 md:py-24 px-6 md:px-10 border-b border-hairline">
      <div className="max-w-5xl mx-auto">{content}</div>
    </section>
  );
}
