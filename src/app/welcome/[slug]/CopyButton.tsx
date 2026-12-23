"use client";

export function CopyButton({ url }: { url: string }) {
  return (
    <button
      onClick={() => navigator.clipboard.writeText(url)}
      className="h-12 border border-line text-ink text-xs hover:border-ink/60 transition-colors"
    >
      Copy link
    </button>
  );
}
