// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PortfolioGallery } from "./PortfolioGallery";
import type { PortfolioItem } from "@/lib/mock-artists";

const pieces: PortfolioItem[] = [
  { id: "a", imageUrl: "/a.jpg", title: "Portrait", style: "Realism", cost: 600, durationHours: 7 },
  { id: "b", imageUrl: "/b.jpg", title: "Florals", style: "Fine detail" },
];

describe("PortfolioGallery", () => {
  it("shows real project information and filters by actual portfolio style", () => {
    render(<PortfolioGallery items={pieces}/>);
    expect(screen.getByText("$600")).toBeVisible();
    expect(screen.getByText(/7 hours/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Fine detail" }));
    expect(screen.getByRole("heading", { name: "Florals" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Portrait" })).not.toBeInTheDocument();
  });

  it("opens the selected work rather than inventing project details", () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; });
    const original = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: showModal });
    render(<PortfolioGallery items={pieces}/>);
    fireEvent.click(screen.getByRole("button", { name: "View Portrait details" }));
    expect(showModal).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog", { name: "Tattoo details" })).toHaveTextContent("Price shown is for completed work");
    expect(screen.getByRole("link", { name: /Discuss your tattoo/ })).toHaveAttribute("href", "#book");
    if (original) Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  });
});
