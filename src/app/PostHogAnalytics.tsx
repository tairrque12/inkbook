"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  applyPostHogRoutePolicy,
  bootstrapPostHog,
  isPostHogExcludedPath,
  resolvePostHogHost,
  resolvePostHogKey,
  shouldLoadPostHog,
  type PostHogWindow,
} from "@/lib/posthog";

/**
 * Client-only PostHog loader (browser snippet, no npm package).
 * - No-op when NEXT_PUBLIC_POSTHOG_KEY is unset (local/CI/preview).
 * - Never loads or captures on excluded private/auth routes.
 * - On client navigation into an excluded route: stops recording + opts out.
 */
export function PostHogAnalytics() {
  const pathname = usePathname() ?? "/";
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const lastPublicPath = useRef<string | null>(null);
  // Static process.env.NEXT_PUBLIC_* access so Next.js inlines at build time.
  const key = resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY);
  const host = resolvePostHogHost(process.env.NEXT_PUBLIC_POSTHOG_HOST);

  useEffect(() => {
    if (!key) {
      return;
    }

    const win = window as PostHogWindow;

    if (isPostHogExcludedPath(pathname)) {
      if (win.posthog) {
        applyPostHogRoutePolicy(win.posthog, pathname);
      }
      return;
    }

    if (!shouldLoadPostHog(pathname, key)) {
      return;
    }

    const client = bootstrapPostHog(key, host, window as PostHogWindow, document, (loadedClient) => {
      applyPostHogRoutePolicy(loadedClient, pathnameRef.current);
    });
    applyPostHogRoutePolicy(client, pathname);

    // SPA navigations: capture $pageview after the initial automatic one.
    if (
      lastPublicPath.current !== null &&
      lastPublicPath.current !== pathname
    ) {
      client.capture?.("$pageview");
    }
    lastPublicPath.current = pathname;
  }, [pathname, key, host]);

  return null;
}
