// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TattooBookingSoftwarePage from "./page";
import { TATTOO_BOOKING_SOFTWARE_FAQS } from "@/lib/structured-data";

vi.mock("../UserNav", () => ({
  UserNav: () => <div data-testid="user-nav" />,
}));

describe("/tattoo-booking-software page", () => {
  it("renders hero CTAs, booking steps, comparison, FAQ, and safe JSON-LD", () => {
    const { container } = render(<TattooBookingSoftwarePage />);

    expect(
      screen.getByRole("heading", {
        name: /Tattoo booking software for custom work/i,
      })
    ).toBeVisible();

    const claimLinks = screen.getAllByRole("link", {
      name: /Claim your free ink-book\.com link/i,
    });
    expect(claimLinks.length).toBeGreaterThanOrEqual(2);
    expect(claimLinks[0]).toHaveAttribute("href", "/signup");

    expect(
      screen.getByRole("link", { name: /Try Miguel’s live page/i })
    ).toHaveAttribute("href", "/miguel");
    expect(screen.getByRole("link", { name: /Open Miguel’s live booking page/i })).toHaveAttribute("href", "/miguel");

    expect(screen.getByText("The idea")).toBeVisible();
    expect(screen.getByText("Where, how big, when")).toBeVisible();
    expect(screen.getByText("One clear request")).toBeVisible();

    expect(
      screen.getByRole("columnheader", { name: /InkBook/i })
    ).toBeVisible();

    for (const faq of TATTOO_BOOKING_SOFTWARE_FAQS) {
      expect(screen.getByText(faq.question)).toBeVisible();
      expect(screen.getByText(faq.answer)).toBeVisible();
    }

    const script = container.querySelector(
      'script[type="application/ld+json"]'
    );
    expect(script).toBeTruthy();
    const html = script?.innerHTML ?? "";
    expect(html).toContain("FAQPage");
    expect(html).toContain("SoftwareApplication");
    expect(html).not.toMatch(/<\/script>/i);
  });
});
