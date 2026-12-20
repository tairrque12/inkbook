// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PaymentGrid } from "./PaymentGrid";

describe("PaymentGrid", () => {
  it("describes the payment methods currently offered via Stripe", () => {
    render(<PaymentGrid />);
    expect(screen.getByText(/Deposits accepted via Stripe/)).toHaveTextContent("all major cards, Apple Pay, Google Pay, and Cash App Pay");
  });

  it("explains that the deposit link follows artist approval", () => {
    render(<PaymentGrid />);
    expect(screen.getByText(/After your consultation is approved/)).toHaveTextContent("secure Stripe link");
  });
});
