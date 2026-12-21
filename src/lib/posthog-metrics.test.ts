// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_HISTOGRAM_BOUNDS_MS,
  METRIC_API_DURATION_MS,
  METRIC_API_REQUESTS,
  METRIC_PAGE_LOAD_MS,
  METRICS_APP,
  METRICS_FETCH_TIMEOUT_MS,
  METRICS_SERVICE_NAME,
  __setMetricsFetchForTests,
  buildCounterMetric,
  buildHistogramMetric,
  buildOtlpPayload,
  emitApiMetrics,
  emitPageLoadMetric,
  exportOtlpMetrics,
  metricsEndpoint,
  readNavigationLoadMs,
  statusClassFromCode,
  withApiMetrics,
} from "./posthog-metrics";

describe("statusClassFromCode", () => {
  it("maps 2xx / 4xx / 5xx", () => {
    expect(statusClassFromCode(200)).toBe("2xx");
    expect(statusClassFromCode(201)).toBe("2xx");
    expect(statusClassFromCode(307)).toBe("2xx");
    expect(statusClassFromCode(400)).toBe("4xx");
    expect(statusClassFromCode(404)).toBe("4xx");
    expect(statusClassFromCode(500)).toBe("5xx");
    expect(statusClassFromCode(503)).toBe("5xx");
  });
});

describe("metricsEndpoint", () => {
  it("defaults to US cloud and strips trailing slash", () => {
    expect(metricsEndpoint(undefined)).toBe(
      "https://us.i.posthog.com/i/v1/metrics"
    );
    expect(metricsEndpoint("https://eu.i.posthog.com/")).toBe(
      "https://eu.i.posthog.com/i/v1/metrics"
    );
  });
});

describe("OTLP payload builders", () => {
  it("builds resourceMetrics with service.name and app: inkbook", () => {
    const payload = buildOtlpPayload([
      buildCounterMetric(METRIC_API_REQUESTS, 1, {
        app: METRICS_APP,
        route: "/api/bookings",
        status_class: "2xx",
      }),
    ]);

    expect(payload.resourceMetrics).toHaveLength(1);
    const resourceAttrs = payload.resourceMetrics[0]!.resource.attributes;
    expect(resourceAttrs).toEqual(
      expect.arrayContaining([
        {
          key: "service.name",
          value: { stringValue: METRICS_SERVICE_NAME },
        },
        { key: "app", value: { stringValue: "inkbook" } },
      ])
    );

    const metric = payload.resourceMetrics[0]!.scopeMetrics[0]!.metrics[0]!;
    expect(metric.name).toBe(METRIC_API_REQUESTS);
    expect("sum" in metric).toBe(true);
    if ("sum" in metric) {
      expect(metric.sum.aggregationTemporality).toBe(1);
      expect(metric.sum.isMonotonic).toBe(true);
      expect(metric.sum.dataPoints[0]!.asInt).toBe("1");
      expect(metric.sum.dataPoints[0]!.attributes).toEqual(
        expect.arrayContaining([
          { key: "app", value: { stringValue: "inkbook" } },
          { key: "route", value: { stringValue: "/api/bookings" } },
          { key: "status_class", value: { stringValue: "2xx" } },
        ])
      );
    }
  });

  it("builds histogram with PostHog default bounds and bucket placement", () => {
    const metric = buildHistogramMetric(
      METRIC_API_DURATION_MS,
      42,
      { app: "inkbook", route: "/api/contact", status_class: "2xx" },
      DEFAULT_HISTOGRAM_BOUNDS_MS,
      "123"
    );
    expect("histogram" in metric).toBe(true);
    if ("histogram" in metric) {
      const dp = metric.histogram.dataPoints[0]!;
      expect(dp.explicitBounds).toEqual([...DEFAULT_HISTOGRAM_BOUNDS_MS]);
      expect(dp.count).toBe("1");
      expect(dp.sum).toBe(42);
      expect(dp.bucketCounts).toHaveLength(DEFAULT_HISTOGRAM_BOUNDS_MS.length + 1);
      // 42 is <= 50 → index of bound 50
      const idx = DEFAULT_HISTOGRAM_BOUNDS_MS.indexOf(50);
      expect(dp.bucketCounts[idx]).toBe("1");
      expect(dp.bucketCounts.filter((c) => c === "1")).toHaveLength(1);
    }
  });

  it("places overflow values in the final +Inf bucket", () => {
    const metric = buildHistogramMetric(
      METRIC_PAGE_LOAD_MS,
      50_000,
      { app: "inkbook", pathname: "/" },
      DEFAULT_HISTOGRAM_BOUNDS_MS,
      "1"
    );
    if ("histogram" in metric) {
      const counts = metric.histogram.dataPoints[0]!.bucketCounts;
      expect(counts[counts.length - 1]).toBe("1");
    }
  });

  it("encodes bool / int / double attribute values in OTLP AnyValue", () => {
    const metric = buildCounterMetric(METRIC_API_REQUESTS, 1, {
      app: "inkbook",
      flagged: true,
      count: 3,
      ratio: 1.5,
    });
    if ("sum" in metric) {
      expect(metric.sum.dataPoints[0]!.attributes).toEqual(
        expect.arrayContaining([
          { key: "flagged", value: { boolValue: true } },
          { key: "count", value: { intValue: "3" } },
          { key: "ratio", value: { doubleValue: 1.5 } },
        ])
      );
    }
  });
});

describe("exportOtlpMetrics", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  type FetchCall = [string, RequestInit | undefined];
  const fetchCalls: FetchCall[] = [];
  let fetchImpl: (
    input: string,
    init?: RequestInit
  ) => Promise<{ ok: boolean; status: number }> = async (input, init) => {
    fetchCalls.push([input, init]);
    return { ok: true, status: 200 };
  };

  beforeEach(() => {
    fetchCalls.length = 0;
    fetchImpl = async (input, init) => {
      fetchCalls.push([input, init]);
      return { ok: true, status: 200 };
    };
    __setMetricsFetchForTests(async (input, init) => fetchImpl(input, init));
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "www.ink-book.com" },
    });
  });

  afterEach(() => {
    __setMetricsFetchForTests();
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
    if (originalHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    else process.env.NEXT_PUBLIC_POSTHOG_HOST = originalHost;
  });

  it("no-ops when key is unset (zero network)", async () => {
    const payload = buildOtlpPayload([
      buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
    ]);
    await expect(exportOtlpMetrics(payload)).resolves.toBe(false);
    expect(fetchCalls).toHaveLength(0);
  });

  it("no-ops when key is blank", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "   ";
    await expect(
      exportOtlpMetrics(
        buildOtlpPayload([
          buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
        ])
      )
    ).resolves.toBe(false);
    expect(fetchCalls).toHaveLength(0);
  });

  it("POSTs OTLP/JSON to /i/v1/metrics with Bearer auth", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";

    const payload = buildOtlpPayload([
      buildCounterMetric(
        METRIC_API_REQUESTS,
        1,
        { app: "inkbook", route: "/api/artists", status_class: "2xx" },
        "999"
      ),
      buildHistogramMetric(
        METRIC_API_DURATION_MS,
        12.5,
        { app: "inkbook", route: "/api/artists", status_class: "2xx" },
        DEFAULT_HISTOGRAM_BOUNDS_MS,
        "999"
      ),
    ]);

    await expect(exportOtlpMetrics(payload)).resolves.toBe(true);

    expect(fetchCalls).toHaveLength(1);
    const [url, init] = fetchCalls[0]!;
    expect(url).toBe("https://us.i.posthog.com/i/v1/metrics");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
      Authorization: "Bearer phc_test_metrics_key",
    });
    expect(init?.keepalive).toBe(true); // jsdom = browser

    const body = JSON.parse(String(init?.body)) as typeof payload;
    expect(body.resourceMetrics[0]!.resource.attributes).toEqual(
      expect.arrayContaining([
        { key: "service.name", value: { stringValue: "inkbook" } },
        { key: "app", value: { stringValue: "inkbook" } },
      ])
    );
    const names = body.resourceMetrics[0]!.scopeMetrics[0]!.metrics.map(
      (m) => m.name
    );
    expect(names).toEqual([METRIC_API_REQUESTS, METRIC_API_DURATION_MS]);
  });

  it("skips metrics on localhost / preview hosts even when key is set", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "localhost" },
    });
    await expect(
      exportOtlpMetrics(
        buildOtlpPayload([
          buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
        ])
      )
    ).resolves.toBe(false);
    expect(fetchCalls).toHaveLength(0);

    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "app.vercel.app" },
    });
    await expect(
      exportOtlpMetrics(
        buildOtlpPayload([
          buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
        ])
      )
    ).resolves.toBe(false);
    expect(fetchCalls).toHaveLength(0);
  });

  it("fails open on network errors", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    fetchImpl = async () => {
      throw new Error("network down");
    };
    await expect(
      exportOtlpMetrics(
        buildOtlpPayload([
          buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
        ])
      )
    ).resolves.toBe(false);
  });

  it("fails open on AbortController timeout", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    fetchImpl = async (_url, init) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    };

    await expect(
      exportOtlpMetrics(
        buildOtlpPayload([
          buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
        ]),
        { timeoutMs: 20 }
      )
    ).resolves.toBe(false);
    expect(METRICS_FETCH_TIMEOUT_MS).toBeLessThanOrEqual(800);
  });

  it("honors keepalive:false and restores the default fetch seam", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    const globalFetch = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<{
        ok: boolean;
        status: number;
      }>
    >(async () => ({ ok: true, status: 200 }));
    vi.stubGlobal("fetch", globalFetch);
    __setMetricsFetchForTests(); // restore default → global fetch

    await exportOtlpMetrics(
      buildOtlpPayload([
        buildCounterMetric(METRIC_API_REQUESTS, 1, { app: "inkbook" }),
      ]),
      { keepalive: false }
    );

    expect(globalFetch).toHaveBeenCalledOnce();
    const init = globalFetch.mock.calls[0]?.[1];
    expect(init?.keepalive).toBeUndefined();
    vi.unstubAllGlobals();
  });
});

describe("emitApiMetrics + withApiMetrics", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  type FetchCall = [string, RequestInit | undefined];
  const fetchCalls: FetchCall[] = [];

  beforeEach(() => {
    fetchCalls.length = 0;
    __setMetricsFetchForTests(async (input, init) => {
      fetchCalls.push([input, init]);
      return { ok: true, status: 200 };
    });
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "www.ink-book.com" },
    });
  });

  afterEach(() => {
    __setMetricsFetchForTests();
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
  });

  it("emits counter + histogram for a successful handler", async () => {
    const handler = withApiMetrics(
      "/api/bookings",
      async (req: Request) => {
        expect(req.method).toBe("GET");
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
    );

    const res = await handler(new Request("http://localhost/api/bookings"));
    expect(res.status).toBe(200);

    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));
    const body = JSON.parse(String(fetchCalls[0]![1]?.body));
    const metrics = body.resourceMetrics[0].scopeMetrics[0].metrics;
    expect(metrics.map((m: { name: string }) => m.name).sort()).toEqual(
      [METRIC_API_DURATION_MS, METRIC_API_REQUESTS].sort()
    );
    const counter = metrics.find(
      (m: { name: string }) => m.name === METRIC_API_REQUESTS
    );
    const attrs = counter.sum.dataPoints[0].attributes;
    expect(attrs).toEqual(
      expect.arrayContaining([
        { key: "app", value: { stringValue: "inkbook" } },
        { key: "route", value: { stringValue: "/api/bookings" } },
        { key: "status_class", value: { stringValue: "2xx" } },
      ])
    );
  });

  it("records 4xx status_class from the response", async () => {
    const handler = withApiMetrics("/api/contact", async (req: Request) => {
      expect(req.url).toContain("/api/contact");
      return new Response("bad", { status: 400 });
    });
    await handler(new Request("http://localhost/api/contact"));
    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));
    const body = JSON.parse(String(fetchCalls[0]![1]?.body));
    const counter = body.resourceMetrics[0].scopeMetrics[0].metrics.find(
      (m: { name: string }) => m.name === METRIC_API_REQUESTS
    );
    expect(counter.sum.dataPoints[0].attributes).toEqual(
      expect.arrayContaining([
        { key: "status_class", value: { stringValue: "4xx" } },
      ])
    );
  });

  it("records 5xx and rethrows when the handler throws", async () => {
    const handler = withApiMetrics("/api/auth/login", async (req: Request) => {
      expect(req).toBeInstanceOf(Request);
      throw new Error("boom");
    });
    await expect(
      handler(new Request("http://localhost/api/auth/login"))
    ).rejects.toThrow("boom");
    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));
    const body = JSON.parse(String(fetchCalls[0]![1]?.body));
    const counter = body.resourceMetrics[0].scopeMetrics[0].metrics.find(
      (m: { name: string }) => m.name === METRIC_API_REQUESTS
    );
    expect(counter.sum.dataPoints[0].attributes).toEqual(
      expect.arrayContaining([
        { key: "status_class", value: { stringValue: "5xx" } },
      ])
    );
  });

  it("treats Next.js redirect throws as 2xx (307)", async () => {
    const handler = withApiMetrics(
      "/api/auth/google/[slug]",
      async (
        req: Request,
        ctx: { params: Promise<{ slug: string }> }
      ) => {
        expect(req).toBeInstanceOf(Request);
        expect(await ctx.params).toEqual({ slug: "x" });
        const err = new Error("NEXT_REDIRECT");
        (err as { digest?: string }).digest =
          "NEXT_REDIRECT;replace;https://x;307";
        throw err;
      }
    );
    await expect(
      handler(new Request("http://localhost/api/auth/google/x"), {
        params: Promise.resolve({ slug: "x" }),
      })
    ).rejects.toThrow("NEXT_REDIRECT");
    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));
    const body = JSON.parse(String(fetchCalls[0]![1]?.body));
    const counter = body.resourceMetrics[0].scopeMetrics[0].metrics.find(
      (m: { name: string }) => m.name === METRIC_API_REQUESTS
    );
    expect(counter.sum.dataPoints[0].attributes).toEqual(
      expect.arrayContaining([
        { key: "status_class", value: { stringValue: "2xx" } },
      ])
    );
  });
});

describe("emitPageLoadMetric + readNavigationLoadMs", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  type FetchCall = [string, RequestInit | undefined];
  const fetchCalls: FetchCall[] = [];

  beforeEach(() => {
    fetchCalls.length = 0;
    __setMetricsFetchForTests(async (input, init) => {
      fetchCalls.push([input, init]);
      return { ok: true, status: 200 };
    });
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "www.ink-book.com" },
    });
  });

  afterEach(() => {
    __setMetricsFetchForTests();
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
  });

  it("emits app.web.page_load_ms with pathname on public routes", async () => {
    emitPageLoadMetric("/artists", 320);
    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));
    const body = JSON.parse(String(fetchCalls[0]![1]?.body));
    const metric = body.resourceMetrics[0].scopeMetrics[0].metrics[0];
    expect(metric.name).toBe(METRIC_PAGE_LOAD_MS);
    expect(metric.histogram.dataPoints[0].attributes).toEqual(
      expect.arrayContaining([
        { key: "app", value: { stringValue: "inkbook" } },
        { key: "pathname", value: { stringValue: "/artists" } },
      ])
    );
    expect(fetchCalls[0]![1]?.keepalive).toBe(true);
  });

  it("skips excluded private routes and /auth", async () => {
    emitPageLoadMetric("/admin/studio", 100);
    emitPageLoadMetric("/dashboard", 100);
    emitPageLoadMetric("/auth/callback", 100);
    emitPageLoadMetric("/onboarding/x/plan", 100);
    await new Promise((r) => setTimeout(r, 30));
    expect(fetchCalls).toHaveLength(0);
  });

  it("reads positive Navigation Timing duration", () => {
    const perf = {
      getEntriesByType: () => [{ duration: 412.5 }],
    } as unknown as Performance;
    expect(readNavigationLoadMs(perf)).toBe(412.5);
    expect(
      readNavigationLoadMs({
        getEntriesByType: () => [],
      } as unknown as Performance)
    ).toBeUndefined();
    expect(
      readNavigationLoadMs({
        getEntriesByType: () => [{ duration: 0 }],
      } as unknown as Performance)
    ).toBeUndefined();
    expect(readNavigationLoadMs(undefined)).toBeUndefined();
  });
});

describe("emitApiMetrics direct", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const fetchCalls: Array<[string, RequestInit | undefined]> = [];

  beforeEach(() => {
    fetchCalls.length = 0;
    __setMetricsFetchForTests(async (input, init) => {
      fetchCalls.push([input, init]);
      return { ok: true, status: 200 };
    });
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "www.ink-book.com" },
    });
  });

  afterEach(() => {
    __setMetricsFetchForTests();
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
  });

  it("is a silent no-op without a key", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    emitApiMetrics("/api/artists", 200, 10);
    await new Promise((r) => setTimeout(r, 30));
    expect(fetchCalls).toHaveLength(0);
  });

  it("falls back to Date.now when performance.now is unavailable", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_metrics_key";
    const originalNow = performance.now;
    // Force the Date.now timing branch in withApiMetrics.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (performance as any).now = undefined;

    const handler = withApiMetrics("/api/artists", async () => {
      return new Response("ok", { status: 201 });
    });
    const res = await handler();
    expect(res.status).toBe(201);
    await vi.waitFor(() => expect(fetchCalls.length).toBeGreaterThan(0));

    performance.now = originalNow;
  });
});
