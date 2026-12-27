/**
 * Lightweight PostHog Metrics (OTLP/HTTP JSON) for inkbook.
 * No npm dependency — native fetch only. Fail-open; no-op without a key.
 */

import {
  isPostHogCaptureHost,
  isPostHogExcludedPath,
  normalizePostHogPath,
} from "@/lib/posthog";

export const METRICS_SERVICE_NAME = "inkbook";
export const METRICS_APP = "inkbook";
export const METRICS_FETCH_TIMEOUT_MS = 800;

/** PostHog SDK default histogram bounds (ms). */
export const DEFAULT_HISTOGRAM_BOUNDS_MS = [
  0, 5, 10, 25, 50, 75, 100, 250, 500, 750, 1000, 2500, 5000, 7500, 10000,
] as const;

export const METRIC_API_REQUESTS = "app.api.requests";
export const METRIC_API_DURATION_MS = "app.api.duration_ms";
export const METRIC_PAGE_LOAD_MS = "app.web.page_load_ms";

export type StatusClass = "2xx" | "4xx" | "5xx";

export type MetricAttributeValue = string | number | boolean;

type OtlpAnyValue =
  | { stringValue: string }
  | { intValue: string }
  | { doubleValue: number }
  | { boolValue: boolean };

type OtlpKeyValue = { key: string; value: OtlpAnyValue };

type OtlpNumberDataPoint = {
  timeUnixNano: string;
  attributes: OtlpKeyValue[];
  asInt?: string;
  asDouble?: number;
};

type OtlpHistogramDataPoint = {
  timeUnixNano: string;
  attributes: OtlpKeyValue[];
  count: string;
  sum: number;
  min: number;
  max: number;
  bucketCounts: string[];
  explicitBounds: number[];
};

export type OtlpExportMetricsRequest = {
  resourceMetrics: Array<{
    resource: { attributes: OtlpKeyValue[] };
    scopeMetrics: Array<{
      scope: { name: string };
      metrics: Array<
        | {
            name: string;
            unit: string;
            sum: {
              aggregationTemporality: number;
              isMonotonic: boolean;
              dataPoints: OtlpNumberDataPoint[];
            };
          }
        | {
            name: string;
            unit: string;
            histogram: {
              aggregationTemporality: number;
              dataPoints: OtlpHistogramDataPoint[];
            };
          }
      >;
    }>;
  }>;
};

/** AGGREGATION_TEMPORALITY_DELTA */
const TEMPORALITY_DELTA = 1;

type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<Pick<Response, "ok" | "status">>;

let fetchImpl: FetchLike = (input, init) =>
  fetch(input, init) as Promise<Pick<Response, "ok" | "status">>;

/** Test seam — restore with `undefined` / default after spies. */
export function __setMetricsFetchForTests(next?: FetchLike): void {
  fetchImpl = next ?? ((input, init) => fetch(input, init));
}

function toOtlpValue(value: MetricAttributeValue): OtlpAnyValue {
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { boolValue: value };
  if (Number.isInteger(value)) return { intValue: String(value) };
  return { doubleValue: value };
}

function toOtlpAttributes(
  attrs: Record<string, MetricAttributeValue>
): OtlpKeyValue[] {
  return Object.entries(attrs).map(([key, value]) => ({
    key,
    value: toOtlpValue(value),
  }));
}

export function statusClassFromCode(status: number): StatusClass {
  if (status >= 500) return "5xx";
  if (status >= 400) return "4xx";
  return "2xx";
}

export function metricsEndpoint(
  host: string | undefined = process.env.NEXT_PUBLIC_POSTHOG_HOST
): string {
  const base = (host || "https://us.i.posthog.com").replace(/\/$/, "");
  return `${base}/i/v1/metrics`;
}

function resolveMetricsKey(
  key: string | undefined = process.env.NEXT_PUBLIC_POSTHOG_KEY
): string | undefined {
  const trimmed = key?.trim();
  return trimmed ? trimmed : undefined;
}

function nowUnixNano(): string {
  // Prefer integer ms * 1e6; avoid BigInt literals for broader TS targets.
  return String(Math.trunc(Date.now()) * 1_000_000);
}

function histogramBucketCounts(
  value: number,
  bounds: readonly number[]
): string[] {
  const counts = new Array(bounds.length + 1).fill(0);
  let placed = false;
  for (let i = 0; i < bounds.length; i++) {
    if (value <= bounds[i]!) {
      counts[i] = 1;
      placed = true;
      break;
    }
  }
  if (!placed) counts[bounds.length] = 1;
  return counts.map(String);
}

function buildResourceAttributes(): OtlpKeyValue[] {
  return toOtlpAttributes({
    "service.name": METRICS_SERVICE_NAME,
    app: METRICS_APP,
  });
}

export function buildCounterMetric(
  name: string,
  value: number,
  attributes: Record<string, MetricAttributeValue>,
  timeUnixNano: string = nowUnixNano()
): OtlpExportMetricsRequest["resourceMetrics"][0]["scopeMetrics"][0]["metrics"][0] {
  return {
    name,
    unit: "1",
    sum: {
      aggregationTemporality: TEMPORALITY_DELTA,
      isMonotonic: true,
      dataPoints: [
        {
          timeUnixNano,
          asInt: String(Math.trunc(value)),
          attributes: toOtlpAttributes(attributes),
        },
      ],
    },
  };
}

export function buildHistogramMetric(
  name: string,
  value: number,
  attributes: Record<string, MetricAttributeValue>,
  bounds: readonly number[] = DEFAULT_HISTOGRAM_BOUNDS_MS,
  timeUnixNano: string = nowUnixNano()
): OtlpExportMetricsRequest["resourceMetrics"][0]["scopeMetrics"][0]["metrics"][0] {
  return {
    name,
    unit: "ms",
    histogram: {
      aggregationTemporality: TEMPORALITY_DELTA,
      dataPoints: [
        {
          timeUnixNano,
          count: "1",
          sum: value,
          min: value,
          max: value,
          bucketCounts: histogramBucketCounts(value, bounds),
          explicitBounds: [...bounds],
          attributes: toOtlpAttributes(attributes),
        },
      ],
    },
  };
}

export function buildOtlpPayload(
  metrics: Array<
    OtlpExportMetricsRequest["resourceMetrics"][0]["scopeMetrics"][0]["metrics"][0]
  >
): OtlpExportMetricsRequest {
  return {
    resourceMetrics: [
      {
        resource: { attributes: buildResourceAttributes() },
        scopeMetrics: [
          {
            scope: { name: "inkbook.posthog-metrics" },
            metrics,
          },
        ],
      },
    ],
  };
}

function isBrowserRuntime(): boolean {
  return typeof window !== "undefined";
}

/**
 * POST an OTLP/JSON ExportMetricsServiceRequest to PostHog.
 * No-op without a project key. Strictly fail-open (errors/timeouts swallowed).
 */
export async function exportOtlpMetrics(
  payload: OtlpExportMetricsRequest,
  options?: {
    key?: string | undefined;
    host?: string | undefined;
    keepalive?: boolean;
    timeoutMs?: number;
  }
): Promise<boolean> {
  // Direct env reads so Next.js can inline NEXT_PUBLIC_* on the client.
  const key = resolveMetricsKey(
    options?.key ?? process.env.NEXT_PUBLIC_POSTHOG_KEY
  );
  if (!key) return false;

  // Browser-only host gate: skip localhost / 127.0.0.1 / *.vercel.app.
  // Server API routes have no window — they still emit when a key is set.
  if (
    typeof window !== "undefined" &&
    !isPostHogCaptureHost(window.location?.hostname)
  ) {
    return false;
  }

  const host = options?.host ?? process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const url = metricsEndpoint(host);
  const timeoutMs = options?.timeoutMs ?? METRICS_FETCH_TIMEOUT_MS;
  const keepalive =
    options?.keepalive ?? (isBrowserRuntime() ? true : false);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      ...(keepalive ? { keepalive: true } : {}),
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function emitApiMetrics(
  route: string,
  status: number,
  durationMs: number
): void {
  const attrs = {
    app: METRICS_APP,
    route,
    status_class: statusClassFromCode(status),
  } as const;

  const timeUnixNano = nowUnixNano();
  const payload = buildOtlpPayload([
    buildCounterMetric(METRIC_API_REQUESTS, 1, attrs, timeUnixNano),
    buildHistogramMetric(
      METRIC_API_DURATION_MS,
      durationMs,
      attrs,
      DEFAULT_HISTOGRAM_BOUNDS_MS,
      timeUnixNano
    ),
  ]);

  void exportOtlpMetrics(payload);
}

/**
 * Client page-load histogram. Pathname only; skips excluded private routes.
 */
export function emitPageLoadMetric(
  pathname: string,
  durationMs: number
): void {
  const path = normalizePostHogPath(pathname);
  if (isPostHogExcludedPath(path)) return;
  // One metric series per artist would swamp the rest.
  if (/^\/(dashboard|onboarding)(\/|$)/.test(path)) return;
  if (path === "/auth" || path.startsWith("/auth/")) return;

  const payload = buildOtlpPayload([
    buildHistogramMetric(METRIC_PAGE_LOAD_MS, durationMs, {
      app: METRICS_APP,
      pathname: path,
    }),
  ]);

  void exportOtlpMetrics(payload, { keepalive: true });
}

/**
 * Read Navigation Timing duration for the current document load (ms).
 * Returns undefined when the API is unavailable or duration is not positive.
 */
export function readNavigationLoadMs(
  perf: Pick<Performance, "getEntriesByType"> | undefined = typeof performance !==
  "undefined"
    ? performance
    : undefined
): number | undefined {
  if (!perf?.getEntriesByType) return undefined;
  const entries = perf.getEntriesByType("navigation");
  const nav = entries[0] as PerformanceNavigationTiming | undefined;
  if (!nav || typeof nav.duration !== "number" || !(nav.duration > 0)) {
    return undefined;
  }
  return nav.duration;
}

function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRouteHandler = (...args: any[]) => Response | Promise<Response>;

/**
 * Wrap a Next.js App Router handler to emit `app.api.requests` +
 * `app.api.duration_ms` with static route pattern (never dynamic IDs).
 */
export function withApiMetrics<T extends AnyRouteHandler>(
  route: string,
  handler: T
): T {
  const wrapped = (async (...args: Parameters<T>) => {
    const start =
      typeof performance !== "undefined" && typeof performance.now === "function"
        ? performance.now()
        : Date.now();
    let status = 500;
    try {
      const response = await handler(...args);
      status = response.status;
      return response;
    } catch (error) {
      if (isNextRedirectError(error)) {
        status = 307;
      } else {
        status = 500;
      }
      throw error;
    } finally {
      const end =
        typeof performance !== "undefined" &&
        typeof performance.now === "function"
          ? performance.now()
          : Date.now();
      emitApiMetrics(route, status, end - start);
    }
  }) as T;

  return wrapped;
}
