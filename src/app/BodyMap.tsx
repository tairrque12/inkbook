"use client";

import { useId, useRef } from "react";
import { zoneLabel } from "@/lib/brief";
import { CENTRE, PAIRED, type View } from "./body-shapes";

interface Zone {
  id: string;
  d: string;
  mirrored: boolean;
}

function zonesFor(view: View): Zone[] {
  const zones: Zone[] = CENTRE[view].map(([id, d]) => ({ id, d, mirrored: false }));
  for (const [key, d] of PAIRED[view]) {
    // Facing you, their left arm is on your right. From behind, sides line up.
    zones.push({ id: `${view === "front" ? "left" : "right"}-${key}`, d, mirrored: false });
    zones.push({ id: `${view === "front" ? "right" : "left"}-${key}`, d, mirrored: true });
  }
  return zones;
}

const ZONES_BY_VIEW: Record<View, Zone[]> = { front: zonesFor("front"), back: zonesFor("back") };

export interface BodySpot {
  zone: string;
  view: View;
}

function Figure({
  view,
  value,
  onPick,
  className,
}: {
  view: View;
  value: BodySpot | null;
  onPick?: (spot: BodySpot) => void;
  className: string;
}) {
  const zones = ZONES_BY_VIEW[view];
  return (
    <svg viewBox="34 6 132 410" className={className} role={onPick ? "group" : "presentation"} aria-label={onPick ? `Body, ${view}` : undefined}>
      <g fill="rgb(var(--sheet))" stroke="rgb(var(--stencil))" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M100 11C113 11 118 21 117 32C116 43 109 51 100 51C91 51 84 43 83 32C82 21 87 11 100 11Z" />
        {view === "front" ? (
          <path fill="none" strokeWidth="1.1" d="M90 30h6M104 30h6M100 31v7M95 43c3 2 7 2 10 0" />
        ) : (
          <path fill="none" strokeWidth="1.1" d="M88 25c4-5 20-5 24 0M91 36c4 4 14 4 18 0" />
        )}
        {/* A wide invisible edge round each zone, so a near miss still counts. */}
        {onPick &&
          zones.map(({ id, d, mirrored }) => (
            <path
              key={`near-${id}`}
              d={d}
              transform={mirrored ? "translate(200 0) scale(-1 1)" : undefined}
              fill="none"
              stroke="transparent"
              strokeWidth="14"
              pointerEvents="stroke"
              aria-hidden
              className="cursor-pointer"
              onClick={() => onPick({ zone: id, view })}
            />
          ))}
        {zones.map(({ id, d, mirrored }) => {
          const on = value?.zone === id && value.view === view;
          const label = zoneLabel(id, view);
          const shape = {
            d,
            transform: mirrored ? "translate(200 0) scale(-1 1)" : undefined,
            fill: on ? (onPick ? "rgb(var(--sun))" : "rgb(var(--stencil))") : undefined,
            strokeWidth: on && onPick ? 4 : undefined,
          };
          if (!onPick) return <path key={id} {...shape} />;
          return (
            <path
              key={id}
              {...shape}
              data-zone={`${view}:${id}`}
              role="radio"
              aria-checked={on}
              aria-label={label}
              tabIndex={-1}
              onClick={() => onPick({ zone: id, view })}
              className={`${on ? "" : "[@media(hover:hover)]:hover:fill-sun/50"} cursor-pointer transition-[fill] focus:outline-none focus-visible:stroke-[3]`}
            >
              <title>{label}</title>
            </path>
          );
        })}
      </g>
    </svg>
  );
}

/** Tap where it goes. Arrow keys walk the zones. */
export function BodyMap({
  value,
  onChange,
}: {
  value: BodySpot | null;
  onChange: (spot: BodySpot) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const order: BodySpot[] = (["front", "back"] as const).flatMap((view) =>
    ZONES_BY_VIEW[view].map(({ id }) => ({ zone: id, view }))
  );

  function onKeyDown(e: React.KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const now = order.findIndex((s) => s.zone === value?.zone && s.view === value?.view);
    onChange(order[now === -1 ? 0 : (now + step + order.length) % order.length]);
  }

  return (
    <div>
      <div
        ref={ref}
        role="radiogroup"
        aria-labelledby={labelId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="grid grid-cols-2 rounded-md border border-line bg-sheet px-1 pb-2 pt-3"
      >
        {(["front", "back"] as const).map((view) => (
          <div key={view} className="flex flex-col items-center">
            <Figure view={view} value={value} onPick={onChange} className="h-auto w-full max-w-[190px] touch-manipulation" />
            <span className="mt-1 text-xs text-graphite">{view === "front" ? "Front" : "Back"}</span>
          </div>
        ))}
      </div>
      <p id={labelId} aria-live="polite" className="mt-2 min-h-7 text-lg text-graphite">
        {value ? (
          <span className="inline-block bg-ink px-2.5 py-1 font-semibold text-white">{zoneLabel(value.zone, value.view)}</span>
        ) : (
          "Tap the spot"
        )}
      </p>
    </div>
  );
}

/** Read-only thumbnail for the artist's inbox and the request page. */
export function BodySpotPreview({ spot, className = "h-28 w-auto" }: { spot: BodySpot; className?: string }) {
  return <Figure view={spot.view} value={spot} className={className} />;
}
