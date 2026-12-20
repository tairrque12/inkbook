"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { PortfolioItem } from "@/lib/mock-artists";

function PieceDetails({ item }: { item: PortfolioItem }) {
  return (
    <div className="space-y-2">
      <h3 className="text-base font-medium text-cream">{item.title || "Tattoo project"}</h3>
      {(item.style || item.placement) && (
        <p className="text-sm text-[#C0B9AF]">{[item.style, item.placement].filter(Boolean).join(" · ")}</p>
      )}
      {(item.cost !== undefined || item.durationHours !== undefined) && (
        <p className="text-sm text-[#C0B9AF]">
          {item.cost !== undefined && <span className="font-semibold text-gold">${item.cost.toLocaleString("en-US")}</span>}
          {item.cost !== undefined && item.durationHours !== undefined && " · "}
          {item.durationHours !== undefined && <span>{item.durationHours} hours</span>}
        </p>
      )}
    </div>
  );
}

export function PortfolioGallery({ items }: { items: PortfolioItem[] }) {
  const [style, setStyle] = useState<string | null>(null);
  const [active, setActive] = useState<PortfolioItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const styles = Array.from(new Set(items.map(item => item.style).filter((value): value is string => !!value)));
  const displayed = style === null ? items : items.filter(item => item.style === style);

  function open(item: PortfolioItem, button: HTMLButtonElement) {
    opener.current = button;
    setActive(item);

  }

  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
  }, [active]);

  function close() {
    dialog.current?.close();
  }

  return (
    <>
      {styles.length > 1 && <div className="mb-7 flex flex-wrap gap-2" aria-label="Filter tattoo styles">
        {[null, ...styles].map(value => (
          <button key={value ?? "all"} type="button" aria-pressed={style === value} onClick={() => setStyle(value)}
            className={`min-h-11 rounded-full border px-5 text-sm transition-colors ${style === value ? "border-gold bg-gold text-black" : "border-white/20 text-[#C0B9AF] hover:border-gold"}`}>
            {value || "All work"}
          </button>
        ))}
      </div>}
      <div className="grid grid-cols-1 gap-x-5 gap-y-9 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {displayed.map(item => (
          <article key={item.id}>
            <button type="button" onClick={e => open(item, e.currentTarget)} aria-label={`View ${item.title || "tattoo project"} details`}
              className="group relative mb-4 block aspect-[4/5] w-full overflow-hidden rounded-sm bg-[#202020] text-left">
              <Image src={item.imageUrl} alt={item.title || "Tattoo portfolio piece"} fill
                sizes="(max-width: 419px) 100vw, (max-width: 1023px) 50vw, 33vw"
                className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"/>
              <span className="absolute bottom-3 right-3 rounded-full bg-black/75 px-3 py-2 text-xs font-medium text-white">View details ↗</span>
            </button>
            <PieceDetails item={item}/>
          </article>
        ))}
      </div>
      <dialog ref={dialog} aria-label="Tattoo details" onClose={() => {setActive(null); opener.current?.focus();}}
        onClick={event => {if (event.target === event.currentTarget) close();}}
        className="artist-dialog w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-md border border-white/15 bg-[#161616] p-0 text-cream backdrop:bg-black/85">
        {active && <div className="relative grid md:grid-cols-2">
          <button type="button" onClick={close} aria-label="Close tattoo details" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/80 text-2xl">×</button>
          <div className="relative min-h-[300px] bg-black md:min-h-[480px]">
            <Image src={active.imageUrl} alt={active.title || "Tattoo portfolio piece"} fill sizes="(max-width: 767px) 90vw, 450px" className="object-contain"/>
          </div>
          <div className="flex flex-col justify-center gap-5 p-6 md:p-10">
            <PieceDetails item={active}/>
            {active.cost !== undefined && <p className="text-sm leading-relaxed text-[#C0B9AF]">Price shown is for completed work. Your project will be individually quoted.</p>}
            <a href="#book" onClick={close} className="artist-primary">Discuss your tattoo ↗</a>
          </div>
        </div>}
      </dialog>
      {items.some(item => item.cost !== undefined) && <p className="mt-8 text-sm leading-relaxed text-[#C0B9AF]">Prices shown are final settled amounts for completed work. Estimates vary by complexity and revision rounds.</p>}
    </>
  );
}
