"use client";

import { useState } from "react";
import { searchPlaces } from "@/lib/brief";
import type { BodySpot } from "./BodyMap";

/** The body map as a list: type a body part, or tap a common area. */
export function PlacementSearch({
  common,
  placement,
  spot,
  onArea,
  onSpot,
  chipClass,
}: {
  common: readonly string[];
  placement: string | null;
  spot: BodySpot | null;
  onArea: (area: string) => void;
  onSpot: (spot: BodySpot) => void;
  chipClass: (on: boolean) => string;
}) {
  const [query, setQuery] = useState("");
  const found = searchPlaces(query);
  return (
    <div className="mt-3">
      <label htmlFor="placement-search" className="mb-2 block text-lg font-bold">
        Or pick from a list
      </label>
      <input
        id="placement-search"
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Calf, ribs, upper back"
        className="min-h-[52px]"
      />
      <div className="mt-2.5 flex flex-wrap gap-2" data-testid="placement-list">
        {query.trim()
          ? found.map(({ label, zone, view }) => {
              const on = spot?.zone === zone && spot.view === view;
              return (
                <button key={label} type="button" aria-pressed={on} onClick={() => onSpot({ zone, view })} className={chipClass(on)}>
                  {label}
                </button>
              );
            })
          : common.map((area) => (
              <button key={area} type="button" aria-pressed={placement === area} onClick={() => onArea(area)} className={chipClass(placement === area)}>
                {area}
              </button>
            ))}
      </div>
      {query.trim() && found.length === 0 && (
        <p role="status" className="text-graphite">
          Nothing by that name. Clear the search and pick the closest area.
        </p>
      )}
    </div>
  );
}
