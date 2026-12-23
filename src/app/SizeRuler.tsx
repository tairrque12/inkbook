"use client";

import { MAX_SIZE_IN, MIN_SIZE_IN, sizeComparison } from "@/lib/brief";

/** Drag the size against a phone and a credit card drawn at the same scale. */
export function SizeRuler({ value, onChange }: { value: number | null; onChange: (inches: number) => void }) {
  const inches = value ?? 5;
  const unit = 100 / MAX_SIZE_IN;
  return (
    <div className="rounded-md border border-line bg-sheet p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <span className="whitespace-nowrap font-display text-[52px] leading-[0.92] text-ink">
          {value ? `${value} ${value === 1 ? "inch" : "inches"}` : "How big?"}
        </span>
        <span className="text-right text-sm text-graphite">{value ? sizeComparison(value) : "Slide to the longest side"}</span>
      </div>
      <svg viewBox="0 0 100 24" className="block w-full" aria-hidden>
        <g fill="none" stroke="rgb(var(--graphite))" strokeWidth="0.35">
          <rect x="0.3" y={16 - 2.8 * unit * 0.9} width={5.8 * unit} height={2.8 * unit * 0.9} rx="1.6" />
          <rect x={5.8 * unit + 4} y={16 - 2.1 * unit * 0.9} width={3.4 * unit} height={2.1 * unit * 0.9} rx="0.8" />
        </g>
        <g fill="rgb(var(--graphite))" fontSize="3" fontFamily="inherit">
          <text x="10.5" y="11.5">phone</text>
          <text x={5.8 * unit + 6.2} y="12.6">bank card</text>
        </g>
        <rect x="0" y="18" width={value ? inches * unit : 0} height="3.4" rx="0.6" fill="rgb(var(--stencil))" />
        <g stroke="rgb(var(--ink) / 0.35)" strokeWidth="0.25">
          {Array.from({ length: MAX_SIZE_IN + 1 }, (_, i) => (
            <line key={i} x1={i * unit} x2={i * unit} y1="21.8" y2={i % 5 ? 22.8 : 24} />
          ))}
        </g>
      </svg>
      <input
        type="range"
        min={MIN_SIZE_IN}
        max={MAX_SIZE_IN}
        step={1}
        value={inches}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => value === null && onChange(inches)}
        aria-label="Size in inches, longest side"
        aria-valuetext={`${inches} inches, ${sizeComparison(inches)}`}
        className="h-11"
      />
    </div>
  );
}
