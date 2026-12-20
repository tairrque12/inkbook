/**
 * Normalize city display casing for UI only (no DB writes).
 * e.g. "austin, tx" → "Austin, TX"; "new york, ny" → "New York, NY"
 */
export function formatCityDisplay(city: string): string {
  const trimmed = city.trim();
  if (!trimmed) return "";

  const commaIdx = trimmed.lastIndexOf(",");
  if (commaIdx === -1) {
    return titleCaseWords(trimmed);
  }

  const cityPart = trimmed.slice(0, commaIdx).trim();
  const regionPart = trimmed.slice(commaIdx + 1).trim();

  if (!cityPart) return regionPart ? formatRegion(regionPart) : "";

  const formattedCity = titleCaseWords(cityPart);
  if (!regionPart) return formattedCity;

  return `${formattedCity}, ${formatRegion(regionPart)}`;
}

function formatRegion(regionPart: string): string {
  return /^[A-Za-z]{2}$/.test(regionPart)
    ? regionPart.toUpperCase()
    : titleCaseWords(regionPart);
}

function titleCaseWords(value: string): string {
  return value
    .split(/\s+/)
    .map((word) =>
      word
        .split("-")
        .map((part) =>
          part.length === 0
            ? part
            : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
        )
        .join("-")
    )
    .join(" ");
}
