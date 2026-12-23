"use client";

import { useId, useRef } from "react";
import { zoneLabel } from "@/lib/brief";

type View = "front" | "back";

/** Half a figure, drawn on the viewer's right of x=100 and mirrored for the other side. */
const LIMBS: [string, string][] = [
  ["shoulder", "M117 71C134 71 149 79 152 99L136 105L133 86Z"],
  ["upper-arm", "M136 107L152 101C157 116 158 133 157 151L142 151C140 135 138 121 136 107Z"],
  ["forearm", "M142 154L157 154C160 173 160 191 157 209L147 209C143 191 142 173 142 154Z"],
  ["hand", "M147 212L157 212C163 221 163 233 156 243C149 243 144 227 147 212Z"],
  ["thigh", "M102 218L134 209C137 241 133 271 127 301L108 301C104 271 102 241 102 218Z"],
  ["lower-leg", "M108 304L127 304C131 330 125 360 120 388L110 388C106 360 105 330 108 304Z"],
  ["foot", "M110 391L120 391C127 398 129 406 125 411L109 411C107 403 108 397 110 391Z"],
];

const PAIRED: Record<View, [string, string][]> = {
  front: [
    ["chest", "M101 73L115 71L131 86L133 118C122 126 109 125 101 122Z"],
    ["ribs", "M132 122C130 141 128 155 127 169L119 169L119 128C124 127 129 125 132 122Z"],
    ["hip", "M101 172L127 172C131 183 133 194 134 206L102 215Z"],
    ...LIMBS,
  ],
  back: [
    ["upper-back", "M101 73L115 71L131 86L133 118C131 127 130 133 129 138L101 138Z"],
    ["hip", "M101 172L127 172C132 183 135 194 134 206C124 217 109 218 101 214Z"],
    ...LIMBS,
  ],
};

const CENTRE: Record<View, [string, string][]> = {
  front: [
    ["neck", "M90 53L110 53L113 69L100 71L87 69Z"],
    ["stomach", "M83 128C89 128 95 127 100 125C105 127 111 128 117 128L117 169L83 169Z"],
  ],
  back: [
    ["neck", "M90 53L110 53L113 69L100 71L87 69Z"],
    ["lower-back", "M71 141L129 141L127 169L73 169Z"],
  ],
};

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
        {zones.map(({ id, d, mirrored }) => {
          const on = value?.zone === id && value.view === view;
          const label = zoneLabel(id, view);
          const shape = {
            d,
            transform: mirrored ? "translate(200 0) scale(-1 1)" : undefined,
            fill: on ? "rgb(var(--stencil))" : undefined,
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
              className={`${on ? "" : "[@media(hover:hover)]:hover:fill-sun"} cursor-pointer transition-[fill] focus:outline-none focus-visible:stroke-[3]`}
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
        className="grid grid-cols-2 rounded-md border border-line bg-sheet px-2 pb-2 pt-3"
      >
        {(["front", "back"] as const).map((view) => (
          <div key={view} className="flex flex-col items-center">
            <Figure view={view} value={value} onPick={onChange} className="h-[300px] w-auto sm:h-[360px]" />
            <span className="mt-1 text-xs text-graphite">{view === "front" ? "Front" : "Back"}</span>
          </div>
        ))}
      </div>
      <p id={labelId} aria-live="polite" className="mt-2 min-h-7 text-lg text-graphite">
        {value ? (
          <span className="font-semibold text-stencil">{zoneLabel(value.zone, value.view)}</span>
        ) : (
          "Tap the spot, or pick an area"
        )}
      </p>
    </div>
  );
}

/** Read-only thumbnail for the artist's inbox and the request page. */
export function BodySpotPreview({ spot, className = "h-28 w-auto" }: { spot: BodySpot; className?: string }) {
  return <Figure view={spot.view} value={spot} className={className} />;
}
