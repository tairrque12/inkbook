// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { UserNav } from "./UserNav";

describe("UserNav", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders Sign in → /login (pill) when signed out — no Get Started", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => ({ authenticated: false }),
    } as Response);

    render(<UserNav />);

    const signIn = await screen.findByRole("link", { name: /sign in/i });
    expect(signIn).toHaveAttribute("href", "/login");
    expect(signIn.className).toMatch(/rounded-full/);
    expect(
      screen.queryByRole("link", { name: /^get started$/i })
    ).not.toBeInTheDocument();
  });

  it("renders dashboard link when signed in (no Sign in)", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => ({ authenticated: true, slug: "miguel" }),
    } as Response);

    render(<UserNav />);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /dashboard/i })).toHaveAttribute(
        "href",
        "/dashboard/miguel"
      );
    });
    expect(screen.queryByRole("link", { name: /sign in/i })).not.toBeInTheDocument();
  });
});
