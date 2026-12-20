import { describe, expect, it } from "vitest";
import { getPortfolioThumbnailMeta } from "./portfolio-thumbnail";

describe("getPortfolioThumbnailMeta", () => {
  it("returns null thumbnail and 0 count for empty/invalid portfolios", () => {
    expect(getPortfolioThumbnailMeta(undefined)).toEqual({
      thumbnail: null,
      portfolioCount: 0,
    });
    expect(getPortfolioThumbnailMeta(null)).toEqual({
      thumbnail: null,
      portfolioCount: 0,
    });
    expect(getPortfolioThumbnailMeta([])).toEqual({
      thumbnail: null,
      portfolioCount: 0,
    });
    expect(getPortfolioThumbnailMeta("nope")).toEqual({
      thumbnail: null,
      portfolioCount: 0,
    });
  });

  it("uses the first valid imageUrl as thumbnail and counts only valid URLs", () => {
    expect(
      getPortfolioThumbnailMeta([
        { id: "a", imageUrl: "  " },
        { id: "b", imageUrl: "/portfolio/MiguelTat1.JPEG" },
        { id: "c", imageUrl: "/portfolio/MiguelTat2.JPEG" },
        { id: "d" },
        null,
      ])
    ).toEqual({
      thumbnail: "/portfolio/MiguelTat1.JPEG",
      portfolioCount: 2,
    });
  });

  it("trims imageUrl values", () => {
    expect(
      getPortfolioThumbnailMeta([{ imageUrl: "  https://cdn.example/x.jpg  " }])
    ).toEqual({
      thumbnail: "https://cdn.example/x.jpg",
      portfolioCount: 1,
    });
  });
});
