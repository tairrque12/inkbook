// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SignupForm } from "./SignupForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("SignupForm", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({ available: true }),
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders deterministic ink-book.com preview (no window.host hydration mismatch)", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, host: "www.ink-book.com" },
    });

    render(<SignupForm />);

    expect(screen.getByText("ink-book.com/")).toBeInTheDocument();
    expect(screen.queryByText("www.ink-book.com/")).not.toBeInTheDocument();
  });

  it("still uses ink-book.com when host is a preview deployment", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, host: "inkbook-git-main.vercel.app" },
    });

    render(<SignupForm />);

    expect(screen.getByText("ink-book.com/")).toBeInTheDocument();
  });
});
