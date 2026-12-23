/**
 * /api/contact appends machine notes in [brackets] to the client's message so
 * they survive without extra columns. Split them back out for display.
 */
export interface RequestNotes {
  text: string;
  pinned: { title: string; imageUrl: string } | null;
}

export function readRequestNotes(message: string | null): RequestNotes {
  let pinned: RequestNotes["pinned"] = null;
  const text = (message ?? "")
    .split("\n")
    .filter((line) => {
      const ref = /^\[Pinned portfolio reference: (.*?)(?: — (\S+))?\]$/.exec(line.trim());
      if (ref) {
        pinned = { title: ref[1], imageUrl: ref[2] ?? "" };
        return false;
      }
      return !/^\[(Flexible dates|Brief): .*\]$/.test(line.trim());
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, pinned };
}
