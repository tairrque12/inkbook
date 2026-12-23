// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { PaymentGrid } from "./PaymentGrid";

describe("PaymentGrid", () => {
  it("says the artist takes the deposit, and claims no processor we don't run", () => {
    const { container } = render(<PaymentGrid artistName="Miguel" />);
    expect(container).toHaveTextContent(/Miguel/);
    expect(container).toHaveTextContent(/deposit/i);
    expect(container).not.toHaveTextContent(/Stripe|Apple Pay|Google Pay/i);
  });
});
