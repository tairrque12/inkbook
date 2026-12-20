// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { SearchArtists } from "./SearchArtists";

describe("SearchArtists city display", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("normalizes city casing on directory cards (UI only)", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => [
        {
          slug: "lowcase",
          name: "Low Case",
          location: "austin, tx",
          styles: ["Realism"],
          bio: "",
        },
        {
          slug: "upcase",
          name: "Up Case",
          location: "LOS ANGELES, CA",
          styles: ["Fine Line"],
          bio: "",
        },
        {
          slug: "multi",
          name: "Multi Word",
          location: "new york, ny",
          styles: [],
          bio: "",
        },
      ],
    } as Response);

    render(<SearchArtists />);

    await waitFor(() => {
      expect(screen.getByText("Austin, TX")).toBeInTheDocument();
    });
    expect(screen.getByText("Los Angeles, CA")).toBeInTheDocument();
    expect(screen.getByText("New York, NY")).toBeInTheDocument();
    expect(screen.queryByText("austin, tx")).not.toBeInTheDocument();
    expect(screen.queryByText("LOS ANGELES, CA")).not.toBeInTheDocument();
  });
});
