"use client";

import Image from "next/image";
import { useEffect, useRef, type RefObject } from "react";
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
  restoreFocusRef,
}: PieceSheetProps) {
  const touchStartX = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const item = items[index];
  const city = formatCityDisplay(location);
  const headerLabel = [artistName, city].filter(Boolean).join(" · ").toUpperCase();

  useEffect(() => {
    if (!open) return;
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
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6"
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
        className="flex h-[min(100dvh,900px)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-bone/15 bg-canvas sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-bone/25 sm:hidden" aria-hidden />

        <div className="flex h-13 shrink-0 items-center justify-between gap-3 px-3.5 py-2">
          <span className="rounded-full border border-bone/10 bg-[#1B1B1F] px-3 py-1.5 text-xs font-semibold text-bone">
            {index + 1} / {items.length}
          </span>
          <span className="truncate text-center text-xs font-semibold uppercase tracking-[0.08em] text-stone">
            {headerLabel}
          </span>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close piece viewer"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#756F66] bg-[#1B1B1F] text-xl text-bone"
          >
            ×
          </button>
        </div>

        <div
          className="relative mx-3.5 mb-3 aspect-[4/5] max-h-[52dvh] shrink-0 overflow-hidden rounded-2xl bg-[#0A0A0B] sm:max-h-[420px]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <Image
            src={item.imageUrl}
            alt={title ? `${title} by ${artistName}` : `Tattoo by ${artistName}`}
            fill
            sizes="(max-width: 640px) 100vw, 512px"
            className="object-contain"
            priority
          />
          {items.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous piece"
                onClick={() => onIndexChange((index - 1 + items.length) % items.length)}
                className="absolute left-2.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#756F66] bg-canvas/80 text-bone"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next piece"
                onClick={() => onIndexChange((index + 1) % items.length)}
                className="absolute right-2.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#756F66] bg-canvas/80 text-bone"
              >
                ›
              </button>
            </>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {title && (
            <h2 className="mb-3 font-serif text-[22px] font-medium leading-tight text-bone">{title}</h2>
          )}
          <div className="grid grid-cols-2 gap-2">
            {placement && (
              <div className="rounded-[10px] border border-bone/10 bg-elevated px-3 py-2.5">
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-stone">
                  Placement
                </p>
                <p className="text-[12.5px] font-semibold text-bone">{placement}</p>
              </div>
            )}
            {item.style?.trim() && (
              <div className="rounded-[10px] border border-bone/10 bg-elevated px-3 py-2.5">
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-stone">
                  Style
                </p>
                <p className="text-[12.5px] font-semibold text-bone">{item.style.trim()}</p>
              </div>
            )}
            {session && (
              <div className="rounded-[10px] border border-bone/10 bg-elevated px-3 py-2.5">
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-stone">
                  Typical Session
                </p>
                <p className="text-[12.5px] font-semibold text-champagne">{session}</p>
              </div>
            )}
            {deposit && (
              <div
                className={`rounded-[10px] border border-bone/10 bg-elevated px-3 py-2.5 ${
                  // When Placement is absent and we have Style + Session + Deposit (3 cards),
                  // span Deposit across row 2 so the right slot isn't empty.
                  !placement && item.style?.trim() && session ? "col-span-2" : ""
                }`}
              >
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-stone">
                  Deposit
                </p>
                <p className="text-[12.5px] font-semibold text-bone">{deposit}</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-bone/10 bg-elevated px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => onToggleSave(item.id)}
            aria-pressed={saved}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#756F66] bg-[#1B1B1F] px-3.5 text-[13px] font-semibold text-bone"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" aria-hidden>
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {saved ? "Saved" : "Save ref"}
          </button>
          <button
            type="button"
            onClick={() => onBookSimilar(item)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-champagne px-5 text-sm font-bold text-canvas"
          >
            Book a piece like this <span aria-hidden>→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
