// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SignupForm } from "./SignupForm";
import {
  clearPendingSignupPassword,
  getPendingSignupPassword,
} from "@/lib/onboarding-store";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

function fillStepOne() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.test" } });
  fireEvent.change(screen.getByLabelText("Artist or studio name"), { target: { value: "Ada Ink" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("SignupForm", () => {
  it("asks only for email and name first, and shows the page as they type", () => {
    render(<SignupForm />);
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Your booking link")).not.toBeInTheDocument();
    expect(screen.getByText("Free to start · Takes ~60 seconds · No credit card required.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Artist or studio name"), { target: { value: "Ada Ink" } });
    expect(screen.getByTestId("page-preview")).toHaveTextContent("ink-book.com/ada-ink");
  });

  it("says what is missing instead of moving on", () => {
    render(<SignupForm />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  beforeEach(() => {
    push.mockReset();
    sessionStorage.clear();
    clearPendingSignupPassword();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({ available: true }),
      })
    );
  });

  afterEach(() => {
    sessionStorage.clear();
    clearPendingSignupPassword();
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

  it("never stores the password in sessionStorage (CodeQL js/clear-text-storage-of-sensitive-data)", async () => {
    render(<SignupForm />);

    fillStepOne();
    fireEvent.change(screen.getByPlaceholderText("8+ characters"), {
      target: { value: "hunter2-secret" },
    });

    await waitFor(() => {
      expect(screen.getByText(/is available/i)).toBeInTheDocument();
    });

    fireEvent.submit(screen.getByRole("button", { name: /Continue/i }).closest("form")!);

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/onboarding/ada-ink/profile");
    });

    const stored = sessionStorage.getItem("inkbook_signup");
    expect(stored).toBeTruthy();
    expect(stored).not.toContain("hunter2-secret");
    expect(stored).not.toMatch(/password/i);
    const parsed = JSON.parse(stored!);
    expect(parsed).toEqual({
      name: "Ada Ink",
      slug: "ada-ink",
      email: "ada@example.test",
    });
    expect(parsed).not.toHaveProperty("password");
    expect(getPendingSignupPassword()).toBe("hunter2-secret");
  });
});
