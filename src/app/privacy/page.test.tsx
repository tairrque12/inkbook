// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage from "./page";

describe("/privacy page", () => {
  it("discloses PostHog analytics, heatmaps, replays, exclusions, masking, and no-sale", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole("heading", { name: /^Privacy$/i })
    ).toBeVisible();

    const body = document.body.textContent ?? "";
    expect(body).toMatch(/PostHog/i);
    expect(body).toMatch(/analytics/i);
    expect(body).toMatch(/heatmap/i);
    expect(body).toMatch(/session replay/i);
    expect(body).toMatch(/admin/i);
    expect(body).toMatch(/dashboard/i);
    expect(body).toMatch(/login/i);
    expect(body).toMatch(/signup/i);
    expect(body).toMatch(/masked/i);
    expect(body).toMatch(/do not sell/i);
  });

  it("links back home for navigation", () => {
    render(<PrivacyPage />);
    const home = screen.getAllByRole("link", { name: /home|inkbook/i });
    expect(home.some((el) => el.getAttribute("href") === "/")).toBe(true);
  });
});
