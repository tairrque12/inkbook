// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  POSTHOG_APP_PROPERTY,
  POSTHOG_EXCLUDED_ROOTS,
  DEFAULT_POSTHOG_HOST,
  applyPostHogRoutePolicy,
  bootstrapPostHog,
  ensurePostHogStub,
  getPostHogInitConfig,
  initializePostHogClient,
  isPostHogExcludedPath,
  resolvePostHogHost,
  resolvePostHogKey,
  shouldLoadPostHog,
  type PostHogClient,
  type PostHogWindow,
} from "./posthog";

describe("isPostHogExcludedPath", () => {
  it.each([
    "/admin",
    "/admin/studio",
    "/admin/studio/settings",
    "/dashboard",
    "/dashboard/studio",
    "/login",
    "/signup",
    "/onboarding",
    "/onboarding/studio/step-1",
    "/welcome",
    "/welcome/studio",
  ])("excludes %s", (path) => {
    expect(isPostHogExcludedPath(path)).toBe(true);
  });

  it.each(["/", "/studio-slug", "/artists", "/tattoo-booking-software", "/privacy", "/miguel"])(
    "allows public route %s",
    (path) => {
      expect(isPostHogExcludedPath(path)).toBe(false);
    }
  );

  it("treats trailing slashes and query/hash as the same path", () => {
    expect(isPostHogExcludedPath("/admin/")).toBe(true);
    expect(isPostHogExcludedPath("/dashboard/studio/?x=1")).toBe(true);
    expect(isPostHogExcludedPath("/login#form")).toBe(true);
    expect(isPostHogExcludedPath("/artists/?q=neo")).toBe(false);
  });

  it("does not treat similar public prefixes as excluded", () => {
    expect(isPostHogExcludedPath("/administrator")).toBe(false);
    expect(isPostHogExcludedPath("/login-help")).toBe(false);
    expect(isPostHogExcludedPath("/welcome-pack")).toBe(false);
  });

  it("lists every required excluded root", () => {
    expect([...POSTHOG_EXCLUDED_ROOTS].sort()).toEqual(
      ["/admin", "/dashboard", "/login", "/onboarding", "/signup", "/welcome"].sort()
    );
  });
});

describe("env + init config", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;
    if (originalHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    else process.env.NEXT_PUBLIC_POSTHOG_HOST = originalHost;
  });

  it("resolves unset / blank key as undefined (local/CI/preview no-op)", () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    expect(resolvePostHogKey()).toBeUndefined();
    expect(resolvePostHogKey(undefined)).toBeUndefined();
    expect(resolvePostHogKey("   ")).toBeUndefined();
  });

  it("resolves a set key and host with us cloud default", () => {
    expect(resolvePostHogKey("phc_test_unit_key")).toBe("phc_test_unit_key");
    expect(resolvePostHogHost(undefined)).toBe(DEFAULT_POSTHOG_HOST);
    expect(resolvePostHogHost("https://custom.example")).toBe(
      "https://custom.example"
    );
  });

  it("builds init config with required product flags + masked inputs", () => {
    const config = getPostHogInitConfig("https://us.i.posthog.com");
    expect(config).toEqual({
      api_host: "https://us.i.posthog.com",
      autocapture: true,
      capture_pageview: true,
      capture_pageleave: true,
      enable_heatmaps: true,
      session_recording: { maskAllInputs: true },
    });
    expect(POSTHOG_APP_PROPERTY).toEqual({ app: "inkbook" });
  });

  it("shouldLoadPostHog is false without key or on excluded paths", () => {
    expect(shouldLoadPostHog("/", undefined)).toBe(false);
    expect(shouldLoadPostHog("/admin/studio", "phc_test_unit_key")).toBe(false);
    expect(shouldLoadPostHog("/", "phc_test_unit_key")).toBe(true);
  });
});

describe("initializePostHogClient + route policy", () => {
  it("inits with config and registers app: inkbook", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };

    initializePostHogClient(posthog, "phc_test_unit_key", DEFAULT_POSTHOG_HOST);

    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test_unit_key",
      getPostHogInitConfig(DEFAULT_POSTHOG_HOST)
    );
    expect(posthog.register).toHaveBeenCalledWith({ app: "inkbook" });
    expect(posthog.__loaded).toBe(true);
  });

  it("stops recording and opts out on excluded routes", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      stopSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      startSessionRecording: vi.fn(),
      has_opted_out_capturing: vi.fn(() => false),
    };

    applyPostHogRoutePolicy(posthog, "/dashboard/studio");
    expect(posthog.stopSessionRecording).toHaveBeenCalledOnce();
    expect(posthog.opt_out_capturing).toHaveBeenCalledOnce();
    expect(posthog.opt_in_capturing).not.toHaveBeenCalled();
  });

  it("opts back in and resumes recording on a public route even when the stub cannot report opt-out", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      stopSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      startSessionRecording: vi.fn(),
      // Loading stub: enqueue-only, synchronous return is undefined.
      has_opted_out_capturing: vi.fn(() => undefined as unknown as boolean),
    };

    applyPostHogRoutePolicy(posthog, "/artists");
    expect(posthog.opt_in_capturing).toHaveBeenCalledOnce();
    expect(posthog.startSessionRecording).toHaveBeenCalledOnce();
  });

  it("passes a loaded callback so policy can be reapplied after array.js loads", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    const loaded = vi.fn();

    initializePostHogClient(
      posthog,
      "phc_test_unit_key",
      DEFAULT_POSTHOG_HOST,
      loaded
    );

    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test_unit_key",
      expect.objectContaining({
        ...getPostHogInitConfig(DEFAULT_POSTHOG_HOST),
        loaded,
      })
    );
  });
});

describe("ensurePostHogStub + bootstrapPostHog", () => {
  beforeEach(() => {
    delete (window as PostHogWindow).posthog;
    document
      .querySelectorAll('script[data-posthog="array"]')
      .forEach((node) => node.remove());
  });

  afterEach(() => {
    delete (window as PostHogWindow).posthog;
    document
      .querySelectorAll('script[data-posthog="array"]')
      .forEach((node) => node.remove());
  });

  it("reuses an existing window.posthog mock without injecting scripts", () => {
    const existing: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    (window as PostHogWindow).posthog = existing;

    const appendSpy = vi.spyOn(document.head, "appendChild");
    const client = ensurePostHogStub(window as PostHogWindow, document);

    expect(client).toBe(existing);
    expect(appendSpy).not.toHaveBeenCalled();
    expect(document.querySelector('script[data-posthog="array"]')).toBeNull();
    appendSpy.mockRestore();
  });

  it("bootstraps once with fake key and injects array.js from assets host", () => {
    const client = bootstrapPostHog(
      "phc_test_unit_key",
      DEFAULT_POSTHOG_HOST,
      window as PostHogWindow,
      document
    );

    const script = document.querySelector(
      'script[data-posthog="array"]'
    ) as HTMLScriptElement | null;
    expect(script).not.toBeNull();
    expect(script?.src).toBe(
      "https://us-assets.i.posthog.com/static/array.js"
    );
    expect(client.__loaded).toBe(true);

    // Second bootstrap must not re-init / duplicate script tags.
    const again = bootstrapPostHog(
      "phc_test_unit_key",
      DEFAULT_POSTHOG_HOST,
      window as PostHogWindow,
      document
    );
    expect(again).toBe(client);
    expect(document.querySelectorAll('script[data-posthog="array"]')).toHaveLength(
      1
    );
  });
});
