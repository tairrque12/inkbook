// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PricingDeposits } from "./PricingDeposits";
import type { PricingTier } from "@/lib/mock-artists";

const tiers: PricingTier[] = [
  {
    label: "Small",
    price: "$100",
    deposit: "$50",
    hours: "1–2 hours",
    description: "Symbols, script, fine line",
  },
  {
    label: "Full Day",
    price: "$800–$1,000",
    deposit: "$100",
    hours: "6+ hours",
    description: "Large arm, chest, back, thigh",
  },
  {
    label: "Full Sleeve",
    price: "$800–$1,000",
    deposit: "$100",
    hours: "4–5 full day sessions",
    description: "Multi-session",
  },
];

describe("PricingDeposits", () => {
  it("renders pricing tiers and deposit trust box from real pricing data", () => {
    render(<PricingDeposits artistName="Miguel" pricing={tiers} />);
    expect(screen.getByRole("heading", { name: /Pricing & Deposits/i })).toBeVisible();
    expect(screen.getByText("Small")).toBeVisible();
    expect(screen.getByText("$100 min")).toBeVisible();
    expect(screen.getByText("$50 deposit")).toBeVisible();
    expect(screen.getByText(/\$800–\$1,000\/ea|\$800–1,000\/ea/)).toBeVisible();
    expect(screen.getByTestId("deposit-trust-box")).toHaveTextContent("No charge today");
    expect(screen.getByTestId("deposit-trust-box")).toHaveTextContent(
      /Miguel sends a deposit link only after approving/
    );
  });

  it("never invents fake prices when pricing is missing", () => {
    render(<PricingDeposits artistName="Ada" pricing={undefined} />);
    expect(screen.getByText(/Pricing hasn't been published yet/i)).toBeVisible();
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument();
    expect(screen.getByTestId("deposit-trust-box")).toBeVisible();
  });

  it("pre-selects a tier into the booking flow via callback", () => {
    const onSelect = vi.fn();
    render(
      <PricingDeposits
        artistName="Miguel"
        pricing={tiers}
        selectedTierLabel="Full Day"
        onSelectTier={onSelect}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /^Full Day/i }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ label: "Full Day" }));
  });
});
