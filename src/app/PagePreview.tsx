import Image from "next/image";

/** A small drawing of an artist's booking page: their link, name, work and Book button. */
export function PagePreview({
  slug,
  name,
  line,
  photos = [],
  dates = [],
}: {
  slug: string;
  name: string;
  line?: string;
  photos?: string[];
  /** Only real open days, never invented ones. */
  dates?: string[];
}) {
  return (
    <div data-testid="page-preview" className="overflow-hidden border-2 border-ink bg-paper text-ink">
      <p className="truncate border-b-2 border-ink bg-sheet px-4 py-2.5 text-[15px] font-semibold">
        ink-book.com/<span className="ph-mask">{slug}</span>
      </p>
      <div className="px-4 pb-4 pt-5">
        <p className="ph-mask line-clamp-2 break-words font-display text-[clamp(3.6rem,9vw,5.6rem)] leading-[0.86] text-sun">{name}</p>
        {line && <p className="mt-2 font-semibold">{line}</p>}
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) =>
            photos[i] ? (
              <span key={i} className="relative aspect-[4/5] bg-sheet">
                <Image src={photos[i]} alt="" fill sizes="150px" className="object-cover" />
              </span>
            ) : (
              <span key={i} className="flex aspect-[4/5] items-center justify-center bg-sheet text-sm font-medium text-graphite">
                {i === 1 && "Your work"}
              </span>
            )
          )}
        </div>
        {dates.length > 0 && <p className="mt-3 text-[15px] font-semibold">Next open: {dates.join(", ")}</p>}
      </div>
      <p className="ph-mask truncate border-t-2 border-ink bg-sun px-4 py-3.5 text-center text-lg font-bold">Book with {name}</p>
    </div>
  );
}
