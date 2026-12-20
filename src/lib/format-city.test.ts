import { describe, it, expect } from "vitest";
import { formatCityDisplay } from "./format-city";

describe("formatCityDisplay", () => {
  it('title-cases city and uppercases 2-letter state: "austin, tx"', () => {
    expect(formatCityDisplay("austin, tx")).toBe("Austin, TX");
  });

  it('normalizes all-caps city+state: "AUSTIN, TX"', () => {
    expect(formatCityDisplay("AUSTIN, TX")).toBe("Austin, TX");
  });

  it('handles multi-word cities: "new york, ny"', () => {
    expect(formatCityDisplay("new york, ny")).toBe("New York, NY");
  });

  it('handles multi-word cities all caps: "LOS ANGELES, CA"', () => {
    expect(formatCityDisplay("LOS ANGELES, CA")).toBe("Los Angeles, CA");
  });

  it("preserves already-formatted city, state", () => {
    expect(formatCityDisplay("Austin, TX")).toBe("Austin, TX");
  });

  it("returns empty string for empty/whitespace input", () => {
    expect(formatCityDisplay("")).toBe("");
    expect(formatCityDisplay("   ")).toBe("");
  });

  it("title-cases city-only strings without a state", () => {
    expect(formatCityDisplay("austin")).toBe("Austin");
    expect(formatCityDisplay("san antonio")).toBe("San Antonio");
  });

  it("does not uppercase non-2-letter regions after a comma", () => {
    expect(formatCityDisplay("paris, france")).toBe("Paris, France");
  });

  it("trims surrounding whitespace", () => {
    expect(formatCityDisplay("  austin, tx  ")).toBe("Austin, TX");
  });

  it("handles hyphenated city names", () => {
    expect(formatCityDisplay("winston-salem, nc")).toBe("Winston-Salem, NC");
  });

  it("handles leading comma / empty city segment", () => {
    expect(formatCityDisplay(", tx")).toBe("TX");
    expect(formatCityDisplay("austin,")).toBe("Austin");
  });

  it("handles awkward hyphens without throwing", () => {
    expect(formatCityDisplay("foo--bar, tx")).toBe("Foo--Bar, TX");
  });
});
