// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminDashboard } from "./AdminDashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

describe("AdminDashboard availability editor", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/consultations")) {
          return { ok: true, json: async () => ({ consultations: [] }) };
        }
        if (String(url).includes("/slots") && !String(url).match(/slots\/.+/)) {
          return {
            ok: true,
            json: async () => ({
              slots: [
                {
                  id: "slot-1",
                  artistSlug: "miguel",
                  startsAt: "2026-12-22T10:00:00.000Z",
                  endsAt: "2026-12-22T18:00:00.000Z",
                  slotType: "full_day",
                  status: "AVAILABLE",
                  createdAt: "2026-12-01T00:00:00.000Z",
                },
              ],
            }),
          };
        }
        return { ok: true, json: async () => ({}) };
      })
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("renders 4 rolling months [0,1,2,3] and toggles/saves dates with zero regression", async () => {
    const now = new Date();
    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const expected = [0, 1, 2, 3].map((offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      return `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
    });

    render(<AdminDashboard slug="miguel" />);

    await waitFor(() => expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Availability/i }));

    for (const label of expected) {
      expect(screen.getByText(label)).toBeVisible();
    }

    // Toggle a future date in month 0 that isn't already saved
    const future = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10);
    if (future.getMonth() === now.getMonth()) {
      const key = [
        future.getFullYear(),
        String(future.getMonth() + 1).padStart(2, "0"),
        String(future.getDate()).padStart(2, "0"),
      ].join("-");
      const btn = screen.getByRole("button", { name: key });
      fireEvent.click(btn);
      await waitFor(() => expect(screen.getByRole("button", { name: /Save Changes/i })).toBeVisible());

      (fetch as ReturnType<typeof vi.fn>).mockClear();
      fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          expect.stringContaining("/api/admin/miguel/slots"),
          expect.objectContaining({ method: "POST" })
        )
      );
    }
  });
});
