"use client";

import Image from "next/image";
import { useState, type CSSProperties, type PointerEvent } from "react";

/** The same piece twice: the stencil on paper, and the healed tattoo. Drag the needle line across. */
export function StencilReveal({
  photo,
  stencil,
  alt,
  sizes,
  priority = false,
  fit = "cover",
  position = "50% 50%",
  className = "relative",
}: {
  photo: string;
  stencil: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  fit?: "cover" | "contain";
  position?: string;
  className?: string;
}) {
  const [wipe, setWipe] = useState<number | null>(null);
  const layer = `absolute inset-0 h-full w-full select-none ${fit === "cover" ? "object-cover" : "object-contain"}`;
  const at = { objectPosition: position };

  // iPhones only move a slider when you grab its thumb, and this one's is invisible.
  // Follow the finger from wherever it lands instead.
  function follow(e: PointerEvent<HTMLInputElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width > 0) setWipe(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100)));
  }

  return (
    <div
      className={`overflow-hidden bg-sheet ${wipe === null ? "stencil-reveal" : ""} ${className}`}
      style={wipe === null ? undefined : ({ "--wipe": `${wipe}%` } as CSSProperties)}
    >
      <Image src={photo} alt={alt} fill priority={priority} sizes={sizes} className={layer} style={at} draggable={false} />
      <div className="absolute inset-0 bg-sheet" style={{ clipPath: "inset(0 0 0 var(--wipe))" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- transparent linework, already sized */}
        <img src={stencil} alt="" className={layer} style={at} draggable={false} />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-stencil"
        style={{ left: "var(--wipe)" }}
      >
        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-stencil text-white">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
          </svg>
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(wipe ?? 50)}
        onChange={(e) => setWipe(Number(e.target.value))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          follow(e);
        }}
        onPointerMove={(e) => e.buttons > 0 && follow(e)}
        aria-label="Slide between the stencil and the finished tattoo"
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        style={{ touchAction: "pan-y" }}
      />
    </div>
  );
}
