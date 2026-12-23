// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PortfolioGallery } from "./PortfolioGallery";
import type { PortfolioItem } from "@/lib/mock-artists";

const pieces: PortfolioItem[] = [
  {
    id: "a",
    imageUrl: "/a.jpg",
    title: "Portrait Study",
    style: "Realism",
    placement: "Forearm",
    cost: 600,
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

describe("PortfolioGallery", () => {
  it("shows a 2-column work grid without per-piece prices", () => {
    render(<PortfolioGallery items={pieces} onInspect={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Selected work" })).toBeVisible();
    expect(screen.getByText(/Tap a piece to see its stencil/i)).toBeVisible();
    expect(screen.getByText("Portrait Study")).toBeVisible();
    expect(screen.getByText(/Forearm · Realism/)).toBeVisible();
    expect(screen.getByText("Florals")).toBeVisible();
    expect(screen.getByText("Fine detail")).toBeVisible();
    expect(screen.queryByText("$600")).not.toBeInTheDocument();
    expect(screen.queryByText(/7 hours/)).not.toBeInTheDocument();
  });

  it("calls onInspect with the tapped piece index and opener button", () => {
    const onInspect = vi.fn();
    render(<PortfolioGallery items={pieces} onInspect={onInspect} />);
    const opener = screen.getByRole("button", { name: /Inspect Portrait Study/i });
    fireEvent.click(opener);
    expect(onInspect).toHaveBeenCalledWith(0, opener);
  });

  it("renders an intentional empty state when there are no photos", () => {
    render(<PortfolioGallery items={[]} onInspect={vi.fn()} />);
    expect(screen.getByText(/No portfolio photos yet/i)).toBeVisible();
  });
});
