"use client";

import Link from "next/link";
import { useEffect } from "react";
import { capturePostHogException } from "@/lib/posthog";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => capturePostHogException(error), [error]);
  return (
    <main className="flex min-h-screen flex-col justify-center gap-6 px-4 sm:px-8">
      <h1 className="font-display text-[clamp(4.4rem,14vw,11rem)] leading-[0.88]">That didn&apos;t load.</h1>
      <p className="max-w-[40ch] text-lg">Something broke on our side. Try again, or go back to the start.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-line">
          Go to the start
        </Link>
      </div>
    </main>
  );
}
