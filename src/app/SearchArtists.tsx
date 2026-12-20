"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { formatCityDisplay } from "@/lib/format-city";
import { ArrowIcon } from "./icons";

export interface DirectoryArtist {
  slug: string;
  name: string;
  location: string;
  styles: string[];
  bio: string;
  thumbnail?: string | null;
  portfolioCount?: number;
}

function artistMonogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

export function SearchArtists({
  showHeading = true,
}: {
  showHeading?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<DirectoryArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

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

      {loading ? (
        <p className="text-stone text-sm">Loading artists…</p>
      ) : results.length === 0 ? (
        <p className="text-stone text-sm">
          No artists found{query ? ` for "${query}"` : ""}.
        </p>
      ) : (
        <ul className="flex flex-col gap-3" role="list">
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
      )}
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
