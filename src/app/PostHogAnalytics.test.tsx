// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { PostHogClient, PostHogWindow } from "@/lib/posthog";

const usePathname = vi.fn(() => "/");

vi.mock("next/navigation", () => ({
  usePathname: () => usePathname(),
}));

function stubProductionHost() {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      ...window.location,
      hostname: "www.ink-book.com",
      pathname: window.location.pathname || "/",
    },
  });
}

describe("PostHogAnalytics", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

  beforeEach(() => {
    usePathname.mockReturnValue("/");
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    delete (window as PostHogWindow).posthog;
    document
      .querySelectorAll('script[data-posthog="array"]')
      .forEach((node) => node.remove());
    stubProductionHost();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({ authenticated: false, slug: null, id: null }),
      }))
    );
    vi.resetModules();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
    if (originalHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    else process.env.NEXT_PUBLIC_POSTHOG_HOST = originalHost;
    delete (window as PostHogWindow).posthog;
    document
      .querySelectorAll('script[data-posthog="array"]')
      .forEach((node) => node.remove());
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "complete",
    });
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("emits zero PostHog network work and does not call register when key is unset", async () => {
    const appendSpy = vi.spyOn(document.head, "appendChild");
    const insertSpy = vi.spyOn(Node.prototype, "insertBefore");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const register = vi.fn();
    (window as PostHogWindow).posthog = {
      init: vi.fn(),
      register,
    };

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    expect(() => render(<PostHogAnalytics />)).not.toThrow();

    await waitFor(() => {
      expect(document.querySelector('script[data-posthog="array"]')).toBeNull();
    });
    // Key unset → clean no-op: never init/register even if a stub was present.
    expect(register).not.toHaveBeenCalled();
    expect(appendSpy).not.toHaveBeenCalled();
    // No PostHog script nodes inserted via insertBefore either.
    const insertedScripts = insertSpy.mock.calls.filter(([node]) => {
      return (
        node instanceof HTMLScriptElement &&
        node.dataset.posthog === "array"
      );
    });
    expect(insertedScripts).toHaveLength(0);
    expect(errorSpy).not.toHaveBeenCalled();

    appendSpy.mockRestore();
    insertSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("initializes PostHog on public routes with required config when key is set", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";
    usePathname.mockReturnValue("/artists");

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });
    const initConfig = vi.mocked(mock.init).mock.calls[0]?.[1];
    expect(vi.mocked(mock.init).mock.calls[0]?.[0]).toBe("phc_test_unit_key");
    expect(mock.register).toHaveBeenCalledWith({ app: "inkbook" });
    expect(initConfig).toMatchObject({
      autocapture: true,
      capture_pageview: true,
      capture_pageleave: true,
      enable_heatmaps: true,
      capture_exceptions: true,
      disable_session_recording: false,
      person_profiles: "identified_only",
      session_recording: { maskAllInputs: true },
      api_host: "https://us.i.posthog.com",
    });
    expect(typeof initConfig?.before_send).toBe("function");
    expect(typeof initConfig?.loaded).toBe("function");
    // before_send drops excluded-route exceptions (fresh module after resetModules).
    expect(
      initConfig?.before_send({
        event: "$exception",
        properties: { $pathname: "/admin/studio" },
      })
    ).toBeNull();
    expect(
      initConfig?.before_send({
        event: "$exception",
        properties: {
          $pathname: "/artists",
          $current_url: "https://www.ink-book.com/artists?q=1",
          email: "x@y.z",
          app: "inkbook",
          token: "phc_test_unit_key",
        },
      })
    ).toMatchObject({
      event: "$exception",
      properties: {
        $pathname: "/artists",
        $current_url: "https://www.ink-book.com/artists",
        app: "inkbook",
        token: "phc_test_unit_key",
      },
    });

    // loaded callback must re-register app after the real SDK boots.
    const realClient: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      opt_in_capturing: vi.fn(),
      startSessionRecording: vi.fn(),
    };
    initConfig?.loaded?.(realClient);
    expect(realClient.register).toHaveBeenCalledWith({ app: "inkbook" });
  });

  it("does not init on excluded routes even when a key is set", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/admin/studio");

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect((window as PostHogWindow).posthog).toBeUndefined();
    });
    expect(document.querySelector('script[data-posthog="array"]')).toBeNull();
  });

  it("stops capturing and session recording when navigating into an excluded route", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/");

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });

    usePathname.mockReturnValue("/dashboard/studio");
    rerender(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.stopSessionRecording).toHaveBeenCalled();
      expect(mock.opt_out_capturing).toHaveBeenCalled();
    });

    usePathname.mockReturnValue("/artists");
    rerender(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.opt_in_capturing).toHaveBeenCalled();
      expect(mock.startSessionRecording).toHaveBeenCalled();
    });
  });

  it("reapplies the current route policy when the SDK loaded callback runs", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/");

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });

    usePathname.mockReturnValue("/admin/studio");
    rerender(<PostHogAnalytics />);

    const loaded = vi.mocked(mock.init).mock.calls[0]?.[1]?.loaded;
    expect(loaded).toEqual(expect.any(Function));
    vi.mocked(mock.stopSessionRecording!).mockClear();
    vi.mocked(mock.opt_out_capturing!).mockClear();
    vi.mocked(mock.register).mockClear();
    loaded?.(mock);

    expect(mock.register).toHaveBeenCalledWith({ app: "inkbook" });
    expect(mock.stopSessionRecording).toHaveBeenCalled();
    expect(mock.opt_out_capturing).toHaveBeenCalled();
  });

  it("skips init on localhost even when a key is set", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "localhost", pathname: "/" },
    });
    usePathname.mockReturnValue("/");

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).not.toHaveBeenCalled();
    });
  });

  it("identifies authenticated users with opaque id only from /api/auth/me", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/");

    vi.mocked(fetch).mockResolvedValue({
      json: async () => ({
        authenticated: true,
        slug: "miguel",
        id: "opaque-user-uuid",
      }),
    } as Response);

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      identify: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.identify).toHaveBeenCalledWith("opaque-user-uuid");
    });
    expect(mock.identify).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(vi.mocked(mock.identify!).mock.calls)).not.toMatch(
      /@|email|phone/i
    );
  });

  it("does not cache identify when client is missing on excluded routes, then identifies after public nav", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/dashboard/miguel");

    vi.mocked(fetch).mockResolvedValue({
      json: async () => ({
        authenticated: true,
        slug: "miguel",
        id: "opaque-user-uuid",
      }),
    } as Response);

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    // Auth probe runs on dashboard but must not permanently cache without a client.
    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    expect((window as PostHogWindow).posthog).toBeUndefined();

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      identify: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    usePathname.mockReturnValue("/miguel");
    rerender(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.identify).toHaveBeenCalledWith("opaque-user-uuid");
    });
  });

  it("flushes pre-init queued conversion events after bootstrap", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/signup");

    // Import after resetModules so the queue is shared with PostHogAnalytics.
    const posthogMod = await import("@/lib/posthog");
    posthogMod.__clearPostHogEventQueueForTests();

    // Simulate child mount before PostHogAnalytics (no window.posthog yet).
    posthogMod.capturePostHogEvent("artist_signup_started");
    expect(posthogMod.__getPostHogEventQueueLengthForTests()).toBe(1);

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      identify: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
      expect(mock.capture).toHaveBeenCalledWith(
        "artist_signup_started",
        expect.objectContaining({ app: "inkbook" })
      );
    });
    expect(posthogMod.__getPostHogEventQueueLengthForTests()).toBe(0);
  });

  it("captures $pageview on client navigation between public routes", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/");

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });
    expect(mock.capture).not.toHaveBeenCalled();

    usePathname.mockReturnValue("/studio-slug");
    rerender(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.capture).toHaveBeenCalledWith("$pageview");
    });
  });

  it("emits app.web.page_load_ms once on a public document load", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/artists");

    const emitPageLoadMetric = vi.fn();
    const readNavigationLoadMs = vi.fn(() => 287);
    vi.doMock("@/lib/posthog-metrics", async () => {
      const actual = await vi.importActual<typeof import("@/lib/posthog-metrics")>(
        "@/lib/posthog-metrics"
      );
      return {
        ...actual,
        emitPageLoadMetric,
        readNavigationLoadMs,
      };
    });

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(emitPageLoadMetric).toHaveBeenCalledWith("/artists", 287);
    });

    usePathname.mockReturnValue("/");
    rerender(<PostHogAnalytics />);
    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });
    expect(emitPageLoadMetric).toHaveBeenCalledTimes(1);
    vi.doUnmock("@/lib/posthog-metrics");
  });

  it("does not emit page_load_ms on excluded routes", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/dashboard/studio");

    const emitPageLoadMetric = vi.fn();
    vi.doMock("@/lib/posthog-metrics", async () => {
      const actual = await vi.importActual<typeof import("@/lib/posthog-metrics")>(
        "@/lib/posthog-metrics"
      );
      return {
        ...actual,
        emitPageLoadMetric,
        readNavigationLoadMs: () => 100,
      };
    });

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect((window as PostHogWindow).posthog).toBeUndefined();
    });
    expect(emitPageLoadMetric).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/posthog-metrics");
  });

  it("waits for window load then defers with setTimeout(0) before emitting page_load_ms", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/artists");

    let readyState: DocumentReadyState = "loading";
    Object.defineProperty(document, "readyState", {
      configurable: true,
      get: () => readyState,
    });

    const loadTiming: { durationMs: number | undefined } = {
      durationMs: undefined,
    };
    const emitPageLoadMetric = vi.fn();
    const readNavigationLoadMs = vi.fn(() => loadTiming.durationMs);
    vi.doMock("@/lib/posthog-metrics", async () => {
      const actual = await vi.importActual<typeof import("@/lib/posthog-metrics")>(
        "@/lib/posthog-metrics"
      );
      return {
        ...actual,
        emitPageLoadMetric,
        readNavigationLoadMs,
      };
    });

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });
    expect(emitPageLoadMetric).not.toHaveBeenCalled();

    loadTiming.durationMs = 412;
    readyState = "complete";
    window.dispatchEvent(new Event("load"));
    // load listener defers readNavigationLoadMs + emit via setTimeout(0)
    expect(emitPageLoadMetric).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(0);

    await waitFor(() => {
      expect(emitPageLoadMetric).toHaveBeenCalledWith("/artists", 412);
    });
    expect(emitPageLoadMetric).toHaveBeenCalledTimes(1);
    expect(readNavigationLoadMs).toHaveBeenCalled();
    vi.useRealTimers();
    vi.doUnmock("@/lib/posthog-metrics");
  });

  it("attributes delayed navigation timing to the initial public pathname after SPA navigation", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/artists");

    let readyState: DocumentReadyState = "interactive";
    Object.defineProperty(document, "readyState", {
      configurable: true,
      get: () => readyState,
    });

    const loadTiming: { durationMs: number | undefined } = {
      durationMs: undefined,
    };
    const emitPageLoadMetric = vi.fn();
    vi.doMock("@/lib/posthog-metrics", async () => {
      const actual = await vi.importActual<typeof import("@/lib/posthog-metrics")>(
        "@/lib/posthog-metrics"
      );
      return {
        ...actual,
        emitPageLoadMetric,
        readNavigationLoadMs: () => loadTiming.durationMs,
      };
    });

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { rerender } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });

    usePathname.mockReturnValue("/");
    rerender(<PostHogAnalytics />);
    expect(emitPageLoadMetric).not.toHaveBeenCalled();

    loadTiming.durationMs = 255;
    readyState = "complete";
    window.dispatchEvent(new Event("load"));

    await waitFor(() => {
      expect(emitPageLoadMetric).toHaveBeenCalledWith("/artists", 255);
    });
    expect(emitPageLoadMetric).not.toHaveBeenCalledWith("/", 255);
    expect(emitPageLoadMetric).toHaveBeenCalledTimes(1);
    vi.doUnmock("@/lib/posthog-metrics");
  });

  it("cleans up the load listener on unmount so page_load_ms is not emitted", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    usePathname.mockReturnValue("/artists");

    Object.defineProperty(document, "readyState", {
      configurable: true,
      get: () => "loading",
    });

    const emitPageLoadMetric = vi.fn();
    vi.doMock("@/lib/posthog-metrics", async () => {
      const actual = await vi.importActual<typeof import("@/lib/posthog-metrics")>(
        "@/lib/posthog-metrics"
      );
      return {
        ...actual,
        emitPageLoadMetric,
        readNavigationLoadMs: () => 180,
      };
    });

    const mock: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      stopSessionRecording: vi.fn(),
      startSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };
    (window as PostHogWindow).posthog = mock;

    const { PostHogAnalytics } = await import("./PostHogAnalytics");
    const { unmount } = render(<PostHogAnalytics />);

    await waitFor(() => {
      expect(mock.init).toHaveBeenCalled();
    });

    unmount();
    window.dispatchEvent(new Event("load"));
    expect(emitPageLoadMetric).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/posthog-metrics");
  });
});
