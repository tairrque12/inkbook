/**
 * Derive a public thumbnail URL + count from an artist portfolio array.
 * Accepts DB JSON or mock portfolio items; ignores empty / invalid imageUrl values.
 */
export function getPortfolioThumbnailMeta(
  portfolio: unknown
): { thumbnail: string | null; portfolioCount: number } {
  if (!Array.isArray(portfolio)) {
    return { thumbnail: null, portfolioCount: 0 };
  }

  const urls: string[] = [];
  for (const item of portfolio) {
    if (!item || typeof item !== "object") continue;
    const raw = (item as { imageUrl?: unknown }).imageUrl;
    if (typeof raw !== "string") continue;
    const url = raw.trim();
    if (!url) continue;
    urls.push(url);
  }

  return {
    thumbnail: urls[0] ?? null,
    portfolioCount: urls.length,
  };
}
