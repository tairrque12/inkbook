// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchArtists } from "./SearchArtists";

const artists = [
  {
    slug: "miguel",
    name: "Miguel",
    location: "Austin, TX",
    styles: ["Realism", "Portrait"],
    bio: "",
    thumbnail: "/portfolio/MiguelTat1.JPEG",
    portfolioCount: 9,
  },
  {
    slug: "juan",
    name: "Juan",
    location: "indio, ca",
    styles: ["Traditional"],
    bio: "",
    thumbnail: null,
    portfolioCount: 0,
  },
];

describe("SearchArtists", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders portfolio thumbnails and formatCityDisplay casing", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => artists,
    } as Response);

    render(<SearchArtists />);

    await waitFor(() => {
      expect(screen.getByText("Miguel")).toBeInTheDocument();
    });

    const thumb = screen.getByRole("link", { name: /miguel/i }).querySelector("img");
    expect(thumb).toHaveAttribute("src", "/portfolio/MiguelTat1.JPEG");
    expect(thumb).toHaveClass("object-cover");

    expect(screen.getByText("Austin, TX")).toBeInTheDocument();
    expect(screen.getByText("Indio, CA")).toBeInTheDocument();
    expect(screen.queryByText(/^indio, ca$/)).not.toBeInTheDocument();
  });

  it("renders monogram + Portfolio coming soon when thumbnail is null", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => artists,
    } as Response);

    render(<SearchArtists />);

    await waitFor(() => {
      expect(screen.getByText("Juan")).toBeInTheDocument();
    });

    const juanLink = screen.getByRole("link", { name: /juan/i });
    expect(juanLink.querySelector("img")).toBeNull();
    expect(juanLink).toHaveTextContent("J");
    expect(screen.getAllByText("Portfolio coming soon").length).toBeGreaterThan(0);
  });

  it("filters by name, city, or style", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue({
      json: async () => artists,
    } as Response);

    render(<SearchArtists />);
    await screen.findByText("Miguel");

    const input = screen.getByRole("textbox", { name: /search artists/i });
    await user.type(input, "indio");

    expect(screen.getByText("Juan")).toBeInTheDocument();
    expect(screen.queryByText("Miguel")).not.toBeInTheDocument();
  });

  it("can hide the section heading for homepage embedding", async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: async () => artists,
    } as Response);

    render(<SearchArtists showHeading={false} />);
    await screen.findByText("Miguel");

    expect(
      screen.queryByRole("heading", { name: /find your/i })
    ).not.toBeInTheDocument();
  });

  it("hero variant shows Option C placeholder, chips, and filters on chip click", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue({
      json: async () => artists,
    } as Response);

    render(<SearchArtists variant="hero" showHeading={false} />);

    const input = screen.getByRole("searchbox", { name: /search artists/i });
    expect(input).toHaveAttribute(
      "placeholder",
      "Search Austin, fine line, Miguel..."
    );
    expect(screen.getByRole("button", { name: /^search$/i })).toBeInTheDocument();

    // Hero hides the full directory until a query is entered
    expect(screen.queryByText("Miguel")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Austin, TX$/i }));
    expect(input).toHaveValue("Austin, TX");

    await waitFor(() => {
      expect(screen.getByText("Miguel")).toBeInTheDocument();
    });
    expect(screen.queryByText("Juan")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Realism$/i }));
    await waitFor(() => {
      expect(screen.getByText("Miguel")).toBeInTheDocument();
    });
  });
});
