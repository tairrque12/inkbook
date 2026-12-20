// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PieceSheet } from "./PieceSheet";
import type { PortfolioItem, PricingTier } from "@/lib/mock-artists";

const items: PortfolioItem[] = [
  {
    id: "a",
    imageUrl: "/a.jpg",
    title: "Portrait Study",
    style: "Realism",
    placement: "Forearm",
    durationHours: 7,
  },
  {
    id: "b",
    imageUrl: "/b.jpg",
    title: "Florals",
    style: "Fine detail",
    placement: "Custom",
  },
];

const tiers: PricingTier[] = [
  {
    label: "Full Day",
    price: "$800–$1,000",
    deposit: "$100",
    hours: "6+ hours",
    description: "Large pieces",
  },
];

describe("PieceSheet", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("renders counter, real metadata tiles only, and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <PieceSheet
        items={items}
        index={0}
        open
        onClose={onClose}
        onIndexChange={vi.fn()}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={vi.fn()}
        onBookSimilar={vi.fn()}
      />
    );

    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("1 / 2")).toBeVisible();
    expect(screen.getByText(/MIGUEL · AUSTIN, TX/i)).toBeVisible();
    expect(screen.getByText("Portrait Study")).toBeVisible();
    expect(screen.getByText("Forearm")).toBeVisible();
    expect(screen.getByText("Realism")).toBeVisible();
    expect(screen.getByText(/Full Day · \$800–\$1,000/)).toBeVisible();
    expect(screen.getByText(/\$100 after approval/)).toBeVisible();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("omits generic placement and session tiles when data is missing", () => {
    render(
      <PieceSheet
        items={items}
        index={1}
        open
        onClose={vi.fn()}
        onIndexChange={vi.fn()}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={vi.fn()}
        onBookSimilar={vi.fn()}
      />
    );
    expect(screen.queryByText("PLACEMENT")).not.toBeInTheDocument();
    expect(screen.getByText("Fine detail")).toBeVisible();
    expect(screen.queryByText("TYPICAL SESSION")).not.toBeInTheDocument();
  });

  it("uses object-contain on canvas background so tall pieces never crop", () => {
    const { container } = render(
      <PieceSheet
        items={items}
        index={0}
        open
        onClose={vi.fn()}
        onIndexChange={vi.fn()}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={vi.fn()}
        onBookSimilar={vi.fn()}
      />
    );
    const img = container.querySelector("img");
    expect(img?.className ?? "").toMatch(/object-contain/);
    expect(container.innerHTML).toMatch(/bg-\[#0A0A0B\]/);
  });

  it("spans Deposit across row 2 when Placement is absent (3-card grid)", () => {
    const noPlacement: typeof items = [
      {
        id: "c",
        imageUrl: "/c.jpg",
        title: "Sleeve Study",
        style: "Realism",
        placement: "Custom",
        durationHours: 7,
      },
    ];
    render(
      <PieceSheet
        items={noPlacement}
        index={0}
        open
        onClose={vi.fn()}
        onIndexChange={vi.fn()}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={vi.fn()}
        onBookSimilar={vi.fn()}
      />
    );
    expect(screen.queryByText("PLACEMENT")).not.toBeInTheDocument();
    const depositCard = screen.getByText("Deposit").parentElement;
    expect(depositCard?.className ?? "").toMatch(/col-span-2/);
  });

  it("navigates with arrows and books a piece like this", () => {
    const onIndexChange = vi.fn();
    const onBookSimilar = vi.fn();
    const onToggleSave = vi.fn();
    render(
      <PieceSheet
        items={items}
        index={0}
        open
        onClose={vi.fn()}
        onIndexChange={onIndexChange}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={onToggleSave}
        onBookSimilar={onBookSimilar}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /next piece/i }));
    expect(onIndexChange).toHaveBeenCalledWith(1);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: /save ref/i }));
    expect(onToggleSave).toHaveBeenCalledWith("a");

    fireEvent.click(screen.getByRole("button", { name: /book a piece like this/i }));
    expect(onBookSimilar).toHaveBeenCalledWith(items[0]);
  });

  it("traps Tab focus inside the dialog and restores focus to the opener on close", () => {
    const opener = document.createElement("button");
    opener.textContent = "Inspect Portrait Study";
    document.body.appendChild(opener);
    opener.focus();
    const restoreFocusRef = { current: opener };
    const onClose = vi.fn();

    const { unmount } = render(
      <PieceSheet
        items={items}
        index={0}
        open
        onClose={onClose}
        onIndexChange={vi.fn()}
        artistName="Miguel"
        location="Austin, TX"
        pricing={tiers}
        savedIds={new Set()}
        onToggleSave={vi.fn()}
        onBookSimilar={vi.fn()}
        restoreFocusRef={restoreFocusRef}
      />
    );

    const dialog = screen.getByRole("dialog");
    const closeBtn = screen.getByRole("button", { name: /close piece viewer/i });
    const bookBtn = screen.getByRole("button", { name: /book a piece like this/i });
    expect(closeBtn).toHaveFocus();

    bookBtn.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(closeBtn).toHaveFocus();

    closeBtn.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(bookBtn).toHaveFocus();

    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});
