"use client";

import { useEffect } from "react";
import { capturePostHogException } from "@/lib/posthog";

/** Shown when the layout itself breaks, so it can't rely on the site's styles. */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => capturePostHogException(error), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", padding: 32 }}>
        <h1>inkbook didn&apos;t load</h1>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 20px" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
