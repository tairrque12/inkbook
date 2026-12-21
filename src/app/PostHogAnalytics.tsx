"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  applyPostHogRoutePolicy,
  bootstrapPostHog,
  flushPostHogEventQueue,
  identifyPostHogUser,
  isPostHogCaptureHost,
  isPostHogExcludedPath,
  resolvePostHogHost,
  resolvePostHogKey,
  shouldLoadPostHog,
  type PostHogWindow,
} from "@/lib/posthog";
import {
  emitPageLoadMetric,
  readNavigationLoadMs,
} from "@/lib/posthog-metrics";

/**
 * Client-only PostHog loader (browser snippet, no npm package).
 * - No-op when NEXT_PUBLIC_POSTHOG_KEY is unset (local/CI/preview).
 * - No-op on non-production hosts (localhost, 127.0.0.1, *.vercel.app).
 * - Never loads or captures on fully excluded private routes (`/admin`, …).
 * - On `/login` / `/signup`: events + identify allowed; Session Replay off.
 * - On client navigation into an excluded route: stops recording + opts out.
 * - Emits app.web.page_load_ms (OTLP) on public document loads.
 * - Privacy-safe identify from `/api/auth/me` (opaque id only).
 */
export function PostHogAnalytics() {
  const pathname = usePathname() ?? "/";
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const lastPublicPath = useRef<string | null>(null);
  const pageLoadEmitted = useRef(false);
  const initialLoadPathname = useRef<string | null>(null);
  const pageLoadPathCaptured = useRef(false);
  const identifiedUserId = useRef<string | null>(null);
  // Static process.env.NEXT_PUBLIC_* access so Next.js inlines at build time.
  const key = resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY);
  const host = resolvePostHogHost(process.env.NEXT_PUBLIC_POSTHOG_HOST);

  useEffect(() => {
    if (!key || !isPostHogCaptureHost(window.location.hostname)) {
      return;
    }

    const win = window as PostHogWindow;

    if (isPostHogExcludedPath(pathname)) {
      if (win.posthog) {
        applyPostHogRoutePolicy(win.posthog, pathname);
      }
      return;
    }

    if (!shouldLoadPostHog(pathname, key, window.location.hostname)) {
      return;
    }

    const client = bootstrapPostHog(
      key,
      host,
      window as PostHogWindow,
      document,
      (loadedClient) => {
        applyPostHogRoutePolicy(loadedClient, pathnameRef.current);
      }
    );
    applyPostHogRoutePolicy(client, pathname);
    // Children may have queued conversion events before this stub existed.
    flushPostHogEventQueue(win);

    // SPA navigations: capture $pageview after the initial automatic one.
    if (
      lastPublicPath.current !== null &&
      lastPublicPath.current !== pathname
    ) {
      client.capture?.("$pageview");
    }
    lastPublicPath.current = pathname;
  }, [pathname, key, host]);

  // Privacy-safe identify for authenticated users (opaque id only).
  useEffect(() => {
    if (!key || !isPostHogCaptureHost(window.location.hostname)) {
      return;
    }

    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; id?: string | null }) => {
        if (cancelled) return;
        const id =
          data.authenticated && typeof data.id === "string"
            ? data.id.trim()
            : "";
        if (!id || identifiedUserId.current === id) return;
        // Only cache when identify actually reached an initialized client —
        // otherwise a dashboard-first load would permanently skip identify
        // after navigating to a public route.
        if (identifyPostHogUser(id)) {
          identifiedUserId.current = id;
        }
      })
      .catch(() => {
        // Fail-open: auth probe must never break the page.
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, key]);

  // Document load histogram once per full page load (Navigation Timing).
  // Hydration often runs before `load`, when PerformanceNavigationTiming.duration
  // is still 0. Wait for loadEventEnd, keep the initial public pathname, and
  // never attribute that timing to a later SPA route change.
  // Defer read+emit with setTimeout(0) so loadEventEnd is non-zero in browsers.
  useEffect(() => {
    if (!key || pageLoadEmitted.current) {
      return;
    }

    if (!isPostHogCaptureHost(window.location.hostname)) {
      return;
    }

    if (!pageLoadPathCaptured.current) {
      pageLoadPathCaptured.current = true;
      if (shouldLoadPostHog(pathname, key, window.location.hostname)) {
        initialLoadPathname.current = pathname;
      }
    }

    const initialPath = initialLoadPathname.current;
    if (!initialPath) {
      return;
    }

    let deferTimer: number | undefined;

    const emitIfReady = () => {
      if (pageLoadEmitted.current) {
        return;
      }
      const durationMs = readNavigationLoadMs();
      if (durationMs === undefined) {
        return;
      }
      pageLoadEmitted.current = true;
      emitPageLoadMetric(initialPath, durationMs);
    };

    const scheduleEmit = () => {
      deferTimer = window.setTimeout(() => {
        deferTimer = undefined;
        emitIfReady();
      }, 0);
    };

    if (document.readyState === "complete") {
      scheduleEmit();
      return () => {
        if (deferTimer !== undefined) {
          window.clearTimeout(deferTimer);
        }
      };
    }

    const onLoad = () => {
      scheduleEmit();
    };
    window.addEventListener("load", onLoad, { once: true });
    return () => {
      window.removeEventListener("load", onLoad);
      if (deferTimer !== undefined) {
        window.clearTimeout(deferTimer);
      }
    };
  }, [pathname, key]);

  return null;
}
