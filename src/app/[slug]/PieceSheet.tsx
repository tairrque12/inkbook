"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type RefObject } from "react";
import { readyStencil } from "@/lib/stencil";
import { StencilReveal } from "../StencilReveal";
import { stencilCanvas } from "../stencil-canvas";
import type { PortfolioItem, PricingTier } from "@/lib/mock-artists";
import { formatCityDisplay } from "@/lib/format-city";
import {
  depositLabel,
  matchPieceTier,
  pieceDisplayPlacement,
  pieceDisplayTitle,
  typicalSessionLabel,
} from "@/lib/piece-caption";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export interface PieceSheetProps {
  items: PortfolioItem[];
  index: number;
  open: boolean;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  artistName: string;
  location: string;
  pricing?: PricingTier[];
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  onBookSimilar: (item: PortfolioItem) => void;
  onTryOn?: (item: PortfolioItem) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

export function PieceSheet({
  items,
  index,
  open,
  onClose,
  onIndexChange,
  artistName,
  location,
  pricing,
  savedIds,
  onToggleSave,
  onBookSimilar,
  onTryOn,
  restoreFocusRef,
}: PieceSheetProps) {
  const touchStartX = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const item = items[index];
  const city = formatCityDisplay(location);
  const headerLabel = [artistName, city].filter(Boolean).join(" · ");

  // The stencil of the piece on screen: null until asked for, false if it can't be traced.
  const [stencil, setStencil] = useState<{ id: string; src: string | false } | null>(null);
  const shown = stencil && item && stencil.id === item.id ? stencil.src : null;

  async function showStencil() {
    if (!item) return;
    const ready = readyStencil(item.imageUrl);
    if (ready) return setStencil({ id: item.id, src: ready });
    try {
      setStencil({ id: item.id, src: (await stencilCanvas(item.imageUrl)).toDataURL("image/png") });
    } catch {
      setStencil({ id: item.id, src: false });
    }
  }

  useEffect(() => {
    if (!open) {
      setStencil(null);
      return;
    }
    const opener = restoreFocusRef?.current ?? null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, [open, restoreFocusRef]);

  useEffect(() => {
    if (!open) return;

    function focusables() {
      return Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if ((e.target as HTMLElement | null)?.matches?.("input[type=range]") && e.key.startsWith("Arrow")) {
        return; // the stencil slider owns its arrow keys
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onIndexChange((index - 1 + items.length) % items.length);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onIndexChange((index + 1) % items.length);
      } else if (e.key === "Tab") {
        const nodes = focusables();
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !dialogRef.current?.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, index, items.length, onClose, onIndexChange]);

  if (!open || !item) return null;

  const title = pieceDisplayTitle(item);
  const placement = pieceDisplayPlacement(item.placement);
  const tier = matchPieceTier(item, pricing);
  const session = typicalSessionLabel(tier);
  const deposit = depositLabel(tier);
  const saved = savedIds.has(item.id);

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.changedTouches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current == null) return;
    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta > 0) onIndexChange((index - 1 + items.length) % items.length);
    else onIndexChange((index + 1) % items.length);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/70 p-0 sm:items-center sm:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Piece details"
        className="grid h-[min(100dvh,900px)] w-full max-w-[1040px] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden rounded-t-md bg-paper sm:h-auto sm:rounded-md md:h-[min(88dvh,760px)] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 md:col-start-2">
          <span className="text-sm font-semibold tabular-nums text-ink">
            {index + 1} / {items.length}
          </span>
          <span className="truncate text-sm text-graphite">{headerLabel}</span>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close piece viewer"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-ink/25 bg-sheet text-xl text-ink hover:border-stencil hover:text-stencil"
          >
            ×
          </button>
        </div>

        <div
          className="relative min-h-0 overflow-hidden bg-sheet md:col-start-1 md:row-span-3 md:row-start-1"
          onTouchStart={shown ? undefined : onTouchStart}
          onTouchEnd={shown ? undefined : onTouchEnd}
        >
          {shown ? (
            <StencilReveal
              key={item.id}
              photo={item.imageUrl}
              stencil={shown}
              alt={title ? `${title} by ${artistName}` : `Tattoo by ${artistName}`}
              sizes="(max-width: 767px) 100vw, 560px"
              fit="contain"
              className="absolute inset-0"
            />
          ) : (
            <Image
              src={item.imageUrl}
              alt={title ? `${title} by ${artistName}` : `Tattoo by ${artistName}`}
              fill
              sizes="(max-width: 767px) 100vw, 560px"
              className="object-contain"
              priority
            />
          )}
          <button
            type="button"
            aria-pressed={Boolean(shown)}
            onClick={() => (shown ? setStencil(null) : showStencil())}
            disabled={shown === false}
            className="btn btn-line absolute bottom-3 left-1/2 -translate-x-1/2"
          >
            {shown === false ? "No stencil for this one" : shown ? "Hide the stencil" : "See the stencil"}
          </button>
          {items.length > 1 && !shown && (
            <>
              <button
                type="button"
                aria-label="Previous piece"
                onClick={() => onIndexChange((index - 1 + items.length) % items.length)}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md border border-ink/25 bg-sheet text-xl text-ink"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next piece"
                onClick={() => onIndexChange((index + 1) % items.length)}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md border border-ink/25 bg-sheet text-xl text-ink"
              >
                ›
              </button>
            </>
          )}
        </div>

        <div className="overflow-y-auto px-4 py-4 md:col-start-2 md:px-6 md:py-7">
          {title && <h2 className="font-display text-[34px] font-semibold leading-none text-ink md:text-5xl">{title}</h2>}
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 md:mt-7 md:grid-cols-1 md:gap-y-0">
            {(
              [
                ["Placement", placement],
                ["Style", item.style?.trim()],
                ["Typical session", session],
                ["Deposit", deposit],
              ] as const
            ).map(
              ([term, detail]) =>
                detail && (
                  <div key={term} className="last:odd:col-span-2 md:flex md:justify-between md:gap-4 md:border-t md:border-line md:py-3">
                    <dt className="text-sm text-graphite">{term}</dt>
                    <dd className="text-[15px] font-semibold text-ink md:text-right">{detail}</dd>
                  </div>
                )
            )}
          </dl>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-line bg-sheet px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] md:col-start-2 md:px-6">
          <button type="button" onClick={() => onBookSimilar(item)} className="btn btn-primary col-span-2">
            Book a piece like this <span aria-hidden>→</span>
          </button>
          {onTryOn && (
            <button type="button" onClick={() => onTryOn(item)} className="btn btn-line">
              Try it on
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleSave(item.id)}
            aria-pressed={saved}
            className={`btn btn-line ${onTryOn ? "" : "col-span-2"}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" aria-hidden>
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {saved ? "Saved" : "Save ref"}
          </button>
        </div>
      </div>
    </div>
  );
}
