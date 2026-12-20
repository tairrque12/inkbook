export function StickyHeader({ artistName, hasPricing, hasPortfolio }: {
  artistName: string;
  hasPricing: boolean;
  hasPortfolio: boolean;
}) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101010]/95 backdrop-blur-md">
        <nav aria-label="Artist navigation" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#top" className="truncate text-lg font-semibold tracking-tight text-cream">{artistName}</a>
          <div className="hidden items-center gap-8 text-sm text-[#C0B9AF] md:flex">
            {hasPortfolio && <a href="#work" className="hover:text-cream">Work</a>}
            {hasPricing && <a href="#pricing" className="hover:text-cream">Pricing</a>}
            <a href="#availability" className="hover:text-cream">Availability</a>
            <a href="#about" className="hover:text-cream">About</a>
          </div>
          <a href="#book" className="artist-primary hidden sm:inline-flex">Book now <span aria-hidden>↗</span></a>
          <a href="#availability" className="inline-flex min-h-11 items-center text-sm text-gold sm:hidden">View dates ↗</a>
        </nav>
      </header>
      <nav aria-label="Mobile quick actions" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#101010]/95 px-4 pt-2 backdrop-blur-md sm:hidden" style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-lg items-center gap-3">
          {hasPortfolio && <a href="#work" className="flex min-h-12 items-center px-2 text-sm text-cream">Work</a>}
          {hasPricing && <a href="#pricing" className="flex min-h-12 items-center px-2 text-sm text-cream">Pricing</a>}
          <a href="#book" className="artist-primary flex-1">Book a consultation <span aria-hidden>↗</span></a>
        </div>
      </nav>
    </>
  );
}
