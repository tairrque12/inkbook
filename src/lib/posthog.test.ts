// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  POSTHOG_APP_PROPERTY,
  POSTHOG_EXCLUDED_ROOTS,
  POSTHOG_EXCEPTION_EXTRA_EXCLUDED_ROOTS,
  POSTHOG_EXCEPTION_PII_KEYS,
  POSTHOG_NO_SESSION_RECORDING_ROOTS,
  POSTHOG_SAFE_SEARCH_CHIPS,
  DEFAULT_POSTHOG_HOST,
  applyPostHogRoutePolicy,
  bootstrapPostHog,
  captureArtistProfileViewed,
  captureArtistSearchFiltered,
  captureArtistSignupStarted,
  captureArtistSignupSubmitted,
  captureBookingRequestStarted,
  captureBookingRequestSubmitted,
  POSTHOG_EVENT_QUEUE_MAX,
  __clearPostHogEventQueueForTests,
  __getPostHogEventQueueLengthForTests,
  capturePostHogEvent,
  ensurePostHogStub,
  flushPostHogEventQueue,
  getPostHogInitConfig,
  identifyPostHogUser,
  initializePostHogClient,
  isPostHogCaptureHost,
  isPostHogExcludedPath,
  isPostHogExceptionExcludedPath,
  isPostHogNoSessionRecordingPath,
  posthogBeforeSend,
  registerPostHogAppProperty,
  resetPostHogUser,
  resolvePostHogHost,
  resolvePostHogKey,
  normalizePostHogPath,
  resolveExceptionPathname,
  scrubExceptionCapture,
  scrubExceptionList,
  scrubExceptionMessageText,
  shouldLoadPostHog,
  shouldQueuePreInitPostHogEvent,
  stampPostHogAppProperty,
  stripUrlQueryAndHash,
  type PostHogCaptureResult,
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
    "/onboarding",
    "/onboarding/studio/step-1",
    "/welcome",
    "/welcome/studio",
  ])("excludes %s", (path) => {
    expect(isPostHogExcludedPath(path)).toBe(true);
  });

  it.each([
    "/",
    "/studio-slug",
    "/artists",
    "/tattoo-booking-software",
    "/privacy",
    "/miguel",
    "/login",
    "/signup",
  ])("allows public or auth-conversion route %s", (path) => {
    expect(isPostHogExcludedPath(path)).toBe(false);
  });

  it("treats trailing slashes and query/hash as the same path", () => {
    expect(isPostHogExcludedPath("/admin/")).toBe(true);
    expect(isPostHogExcludedPath("/dashboard/studio/?x=1")).toBe(true);
    expect(isPostHogExcludedPath("/artists/?q=neo")).toBe(false);
  });

  it("does not treat similar public prefixes as excluded", () => {
    expect(isPostHogExcludedPath("/administrator")).toBe(false);
    expect(isPostHogExcludedPath("/welcome-pack")).toBe(false);
  });

  it("lists every required fully excluded root (admin always included)", () => {
    expect([...POSTHOG_EXCLUDED_ROOTS].sort()).toEqual(
      ["/admin", "/dashboard", "/onboarding", "/welcome"].sort()
    );
    expect(POSTHOG_EXCLUDED_ROOTS).toContain("/admin");
  });

  it("keeps login/signup as no-session-recording (events allowed)", () => {
    expect([...POSTHOG_NO_SESSION_RECORDING_ROOTS].sort()).toEqual(
      ["/login", "/signup"].sort()
    );
    expect(isPostHogNoSessionRecordingPath("/login")).toBe(true);
    expect(isPostHogNoSessionRecordingPath("/signup")).toBe(true);
    expect(isPostHogNoSessionRecordingPath("/admin")).toBe(true);
    expect(isPostHogNoSessionRecordingPath("/artists")).toBe(false);
  });
});

describe("isPostHogCaptureHost", () => {
  it("skips localhost, 127.0.0.1, and *.vercel.app", () => {
    expect(isPostHogCaptureHost("localhost")).toBe(false);
    expect(isPostHogCaptureHost("127.0.0.1")).toBe(false);
    expect(isPostHogCaptureHost("inkbook-git-main.vercel.app")).toBe(false);
    expect(isPostHogCaptureHost("preview-abc.vercel.app")).toBe(false);
  });

  it("allows production hosts when a key would be set", () => {
    expect(isPostHogCaptureHost("www.ink-book.com")).toBe(true);
    expect(isPostHogCaptureHost("ink-book.com")).toBe(true);
  });

  it("rejects blank / missing hostnames", () => {
    expect(isPostHogCaptureHost("")).toBe(false);
    expect(isPostHogCaptureHost("   ")).toBe(false);
    expect(isPostHogCaptureHost(undefined)).toBe(false);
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

  it("builds init config with required product flags + masked inputs + exception capture + replay", () => {
    const config = getPostHogInitConfig("https://us.i.posthog.com");
    expect(config).toMatchObject({
      api_host: "https://us.i.posthog.com",
      autocapture: true,
      capture_pageview: true,
      capture_pageleave: true,
      enable_heatmaps: true,
      capture_exceptions: true,
      disable_session_recording: false,
      person_profiles: "identified_only",
      session_recording: { maskAllInputs: true },
    });
    expect(config.before_send).toBe(posthogBeforeSend);
    expect(POSTHOG_APP_PROPERTY).toEqual({ app: "inkbook" });
    // No person_profiles / init flag that would block replay or identify.
    expect(config).not.toHaveProperty("advanced_disable_decide");
  });

  it("shouldLoadPostHog is false without key, on excluded paths, or non-prod hosts", () => {
    expect(shouldLoadPostHog("/", undefined, "www.ink-book.com")).toBe(false);
    expect(
      shouldLoadPostHog("/admin/studio", "phc_test_unit_key", "www.ink-book.com")
    ).toBe(false);
    expect(
      shouldLoadPostHog("/", "phc_test_unit_key", "localhost")
    ).toBe(false);
    expect(
      shouldLoadPostHog("/", "phc_test_unit_key", "127.0.0.1")
    ).toBe(false);
    expect(
      shouldLoadPostHog("/", "phc_test_unit_key", "inkbook.vercel.app")
    ).toBe(false);
    expect(
      shouldLoadPostHog("/", "phc_test_unit_key", "www.ink-book.com")
    ).toBe(true);
    expect(
      shouldLoadPostHog("/signup", "phc_test_unit_key", "www.ink-book.com")
    ).toBe(true);
  });

  it("passes capture_exceptions + replay flags when NEXT_PUBLIC_POSTHOG_KEY is configured", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_unit_key";
    expect(resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY)).toBe(
      "phc_test_unit_key"
    );

    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    initializePostHogClient(
      posthog,
      resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY)!,
      DEFAULT_POSTHOG_HOST
    );

    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test_unit_key",
      expect.objectContaining({
        capture_exceptions: true,
        disable_session_recording: false,
        person_profiles: "identified_only",
        before_send: posthogBeforeSend,
        session_recording: { maskAllInputs: true },
      })
    );
    expect(posthog.register).toHaveBeenCalledWith({ app: "inkbook" });
  });

  it("clean no-op when NEXT_PUBLIC_POSTHOG_KEY is unset (direct process.env read)", () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    expect(resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY)).toBeUndefined();
    expect(
      shouldLoadPostHog(
        "/",
        process.env.NEXT_PUBLIC_POSTHOG_KEY,
        "www.ink-book.com"
      )
    ).toBe(false);

    // Gate: bootstrap/register must not run when key is unset.
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    const key = resolvePostHogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY);
    if (key) {
      initializePostHogClient(posthog, key, DEFAULT_POSTHOG_HOST);
    }
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.register).not.toHaveBeenCalled();
  });
});

describe("$exception before_send scrubbing", () => {
  it("excludes /admin, /api, and existing private roots for exceptions", () => {
    expect([...POSTHOG_EXCEPTION_EXTRA_EXCLUDED_ROOTS]).toEqual(["/api"]);
    expect(isPostHogExceptionExcludedPath("/admin")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/admin/studio")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/api")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/api/contact")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/dashboard")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/login")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/signup")).toBe(true);
    expect(isPostHogExceptionExcludedPath("/artists")).toBe(false);
    // Loading exclusion still omits /api (page analytics can run on public pages).
    expect(isPostHogExcludedPath("/api/contact")).toBe(false);
  });

  it("drops $exception events on excluded routes via before_send (return null)", () => {
    const dropped = [
      "/admin",
      "/admin/studio",
      "/api/contact",
      "/dashboard/studio",
      "/login",
      "/signup",
      "/onboarding/step-1",
      "/welcome",
    ];

    for (const path of dropped) {
      const event: PostHogCaptureResult = {
        event: "$exception",
        properties: {
          $pathname: path,
          $current_url: `https://www.ink-book.com${path}?token=secret#frag`,
        },
      };
      expect(posthogBeforeSend(event)).toBeNull();
    }
  });

  it("stamps app: inkbook on every event via before_send (register + fallback)", () => {
    const pageview: PostHogCaptureResult = {
      event: "$pageview",
      properties: {
        $current_url: "https://www.ink-book.com/artists?q=neo#top",
        email: "keep@example.com",
      },
    };
    const stamped = posthogBeforeSend(pageview);
    expect(stamped).not.toBe(pageview);
    expect(stamped?.properties?.app).toBe("inkbook");
    expect(stamped?.properties?.email).toBe("keep@example.com");

    const optIn = posthogBeforeSend({
      event: "$opt_in",
      properties: {},
    });
    expect(optIn?.properties?.app).toBe("inkbook");

    expect(posthogBeforeSend(null)).toBeNull();
    expect(
      stampPostHogAppProperty({ event: "$pageview", properties: {} }).properties
        ?.app
    ).toBe("inkbook");
  });

  it("never lets an event leave without app even if properties omitted", () => {
    const result = posthogBeforeSend({ event: "$pageview" });
    expect(result?.properties).toEqual({ app: "inkbook" });
  });

  it("strips URL query/hash and PII keys from $exception payloads", () => {
    const event: PostHogCaptureResult = {
      event: "$exception",
      properties: {
        $pathname: "/artists",
        $current_url: "https://www.ink-book.com/artists?email=a@b.com#section",
        $referrer: "https://google.com/search?q=inkbook#results",
        $initial_referrer: "https://ref.example/path?utm=1",
        $session_entry_url: "https://www.ink-book.com/?ref=abc",
        $session_entry_referrer: "https://example.com/?secret=private#x",
        email: "artist@example.com",
        password: "hunter2",
        phone: "+15551212",
        // SDK-owned project token must survive top-level scrubbing.
        token: "phc_test_unit_key",
        // App super property must survive exception scrubbing (not a PII key).
        app: "inkbook",
        safe_flag: "ok",
        $set: {
          email: "nested@example.com",
          token: "user-secret-token",
          plan: "pro",
        },
      },
    };

    const scrubbed = posthogBeforeSend(event);
    expect(scrubbed).not.toBeNull();
    expect(scrubbed?.properties).toMatchObject({
      $pathname: "/artists",
      $current_url: "https://www.ink-book.com/artists",
      $referrer: "https://google.com/search",
      $initial_referrer: "https://ref.example/path",
      $session_entry_url: "https://www.ink-book.com/",
      $session_entry_referrer: "https://example.com/",
      token: "phc_test_unit_key",
      app: "inkbook",
      safe_flag: "ok",
      $set: { plan: "pro" },
    });
    expect(scrubbed?.properties).not.toHaveProperty("email");
    expect(scrubbed?.properties).not.toHaveProperty("password");
    expect(scrubbed?.properties).not.toHaveProperty("phone");
    expect(
      (scrubbed?.properties?.["$set"] as Record<string, unknown>)?.email
    ).toBeUndefined();
    expect(
      (scrubbed?.properties?.["$set"] as Record<string, unknown>)?.token
    ).toBeUndefined();
    expect(POSTHOG_EXCEPTION_PII_KEYS).not.toContain("app");

    for (const key of ["email", "password", "phone", "token"] as const) {
      expect(POSTHOG_EXCEPTION_PII_KEYS).toContain(key);
    }
    expect(stripUrlQueryAndHash("https://x.test/a?b=1#c")).toBe(
      "https://x.test/a"
    );
    expect(scrubExceptionCapture(event).properties?.["$current_url"]).toBe(
      "https://www.ink-book.com/artists"
    );
  });

  it("deeply scrubs $exception_list messages and stack frame URLs", () => {
    expect(
      scrubExceptionMessageText(
        "Failed for artist@example.com at https://cdn.example/app.js?v=1#L2 dial +1 (555) 123-4567"
      )
    ).toBe(
      "Failed for [REDACTED_EMAIL] at https://cdn.example/app.js dial [REDACTED_PHONE]"
    );
    // Short digit runs matched by the phone regex must stay unredacted.
    expect(scrubExceptionMessageText("code 12-34 ok")).toContain("12-34");

    const list = scrubExceptionList([
      {
        type: "TypeError",
        value:
          "Cannot read props of undefined for user@inkbook.test calling https://api.example/v1?token=abc#frag phone 555-867-5309",
        stacktrace: {
          frames: [
            {
              filename: "https://cdn.example/chunk.js?hash=1#source",
              abs_path: "/static/chunk.js?v=2#L10",
              url: "https://www.ink-book.com/artists?ref=x#y",
              function: "render",
              lineno: 10,
            },
            {
              filename: "/clean/path.js",
              abs_path: "/clean/path.js",
              function: "main",
            },
            null,
            "skip-me",
            { filename: 123, abs_path: null },
          ],
        },
      },
      null,
      "not-an-object",
      {
        type: "Error",
        value: 42,
        stacktrace: { frames: "not-an-array" },
      },
      {
        type: "Error",
        stacktrace: { no_frames: true },
      },
    ]);

    expect(list).toEqual([
      {
        type: "TypeError",
        value:
          "Cannot read props of undefined for [REDACTED_EMAIL] calling https://api.example/v1 phone [REDACTED_PHONE]",
        stacktrace: {
          frames: [
            {
              filename: "https://cdn.example/chunk.js",
              abs_path: "/static/chunk.js",
              url: "https://www.ink-book.com/artists",
              function: "render",
              lineno: 10,
            },
            {
              filename: "/clean/path.js",
              abs_path: "/clean/path.js",
              function: "main",
            },
            null,
            "skip-me",
            { filename: 123, abs_path: null },
          ],
        },
      },
      null,
      "not-an-object",
      {
        type: "Error",
        value: 42,
        stacktrace: { frames: "not-an-array" },
      },
      {
        type: "Error",
        stacktrace: { no_frames: true },
      },
    ]);
    expect(scrubExceptionList("not-a-list")).toBe("not-a-list");
    expect(scrubExceptionList(null)).toBeNull();

    const scrubbed = posthogBeforeSend({
      event: "$exception",
      properties: {
        $pathname: "/artists",
        $exception_message:
          "Boom email=leak@example.com url=https://x.test/a?b=1#c tel=+15551234567",
        $exception_list: [
          {
            type: "Error",
            value: "leak@example.com https://x.test/a?b=1#c +15551234567",
            stacktrace: {
              frames: [
                {
                  filename: "https://assets.example/app.js?cache=1",
                  abs_path: "https://assets.example/app.js?cache=1#L1",
                  url: "//cdn.example/x.js?q=1",
                },
              ],
            },
          },
        ],
      },
    });

    expect(scrubbed?.properties?.["$exception_message"]).toBe(
      "Boom email=[REDACTED_EMAIL] url=https://x.test/a tel=[REDACTED_PHONE]"
    );
    expect(scrubbed?.properties?.["$exception_list"]).toEqual([
      {
        type: "Error",
        value: "[REDACTED_EMAIL] https://x.test/a [REDACTED_PHONE]",
        stacktrace: {
          frames: [
            {
              filename: "https://assets.example/app.js",
              abs_path: "https://assets.example/app.js",
              url: "//cdn.example/x.js",
            },
          ],
        },
      },
    ]);
  });

  it("resolves exception pathnames from url, location fallbacks, and edge URLs", () => {
    expect(normalizePostHogPath("")).toBe("/");
    expect(resolveExceptionPathname({}, "/artists")).toBe("/artists");
    expect(
      resolveExceptionPathname({
        $current_url: "https://www.ink-book.com/studio-slug?x=1#y",
      })
    ).toBe("/studio-slug");
    expect(
      resolveExceptionPathname({
        $current_url: "   ",
      })
    ).toBe(normalizePostHogPath(window.location.pathname));
    expect(
      resolveExceptionPathname({
        $current_url: "not-a-url",
      })
    ).toBe(normalizePostHogPath(window.location.pathname));
    expect(
      resolveExceptionPathname({
        $current_url: "/relative/path?x=1",
      })
    ).toBe("/relative/path");
    // Scheme-like but invalid absolute URL → catch + non-path → undefined → fallback.
    expect(
      resolveExceptionPathname(
        { $current_url: "http://[" },
        "/fallback-from-arg"
      )
    ).toBe("/fallback-from-arg");

    const originalPath = window.location.pathname;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { pathname: "/from-window" },
    });
    expect(resolveExceptionPathname(undefined)).toBe("/from-window");
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { pathname: "" },
    });
    expect(resolveExceptionPathname({})).toBe("/");
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { pathname: originalPath },
    });

    expect(
      posthogBeforeSend({
        event: "$exception",
        properties: {
          $current_url: "https://www.ink-book.com/api/auth/signup?x=1",
        },
      })
    ).toBeNull();

    expect(
      scrubExceptionCapture({
        event: "$exception",
        properties: undefined,
      }).properties
    ).toEqual({});
  });

  it("resolves excluded path from $current_url when $pathname is absent", () => {
    expect(
      posthogBeforeSend({
        event: "$exception",
        properties: {
          $current_url: "https://www.ink-book.com/api/auth/signup?x=1",
        },
      })
    ).toBeNull();
  });
});

describe("initializePostHogClient + route policy", () => {
  it("inits with config and registers app: inkbook immediately after init", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };

    initializePostHogClient(posthog, "phc_test_unit_key", DEFAULT_POSTHOG_HOST);

    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test_unit_key",
      expect.objectContaining({
        ...getPostHogInitConfig(DEFAULT_POSTHOG_HOST),
        loaded: expect.any(Function),
      })
    );
    expect(posthog.register).toHaveBeenCalledWith({ app: "inkbook" });
    expect(posthog.__loaded).toBe(true);
  });

  it("re-registers app: inkbook inside loaded after array.js boots", () => {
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

    const initConfig = vi.mocked(posthog.init).mock.calls[0]?.[1];
    expect(initConfig?.loaded).toEqual(expect.any(Function));

    const realClient: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    vi.mocked(posthog.register).mockClear();
    initConfig?.loaded?.(realClient);

    expect(realClient.register).toHaveBeenCalledWith({ app: "inkbook" });
    expect(loaded).toHaveBeenCalledWith(realClient);
  });

  it("registers app via registerPostHogAppProperty helper", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
    };
    registerPostHogAppProperty(posthog);
    expect(posthog.register).toHaveBeenCalledWith({ app: "inkbook" });
  });

  it("stops recording and opts out on excluded routes (admin included)", () => {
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

    vi.mocked(posthog.stopSessionRecording!).mockClear();
    vi.mocked(posthog.opt_out_capturing!).mockClear();
    applyPostHogRoutePolicy(posthog, "/admin/studio");
    expect(posthog.stopSessionRecording).toHaveBeenCalledOnce();
    expect(posthog.opt_out_capturing).toHaveBeenCalledOnce();
  });

  it("opts in for signup/login conversion events but keeps Session Replay off", () => {
    const posthog: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      stopSessionRecording: vi.fn(),
      opt_out_capturing: vi.fn(),
      opt_in_capturing: vi.fn(),
      startSessionRecording: vi.fn(),
    };

    applyPostHogRoutePolicy(posthog, "/signup");
    expect(posthog.opt_in_capturing).toHaveBeenCalledOnce();
    expect(posthog.stopSessionRecording).toHaveBeenCalledOnce();
    expect(posthog.startSessionRecording).not.toHaveBeenCalled();
    expect(posthog.opt_out_capturing).not.toHaveBeenCalled();

    vi.mocked(posthog.opt_in_capturing!).mockClear();
    vi.mocked(posthog.stopSessionRecording!).mockClear();
    applyPostHogRoutePolicy(posthog, "/login");
    expect(posthog.opt_in_capturing).toHaveBeenCalledOnce();
    expect(posthog.stopSessionRecording).toHaveBeenCalledOnce();
    expect(posthog.startSessionRecording).not.toHaveBeenCalled();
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

  it("wraps a caller loaded callback so policy can be reapplied after array.js loads", () => {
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
        loaded: expect.any(Function),
      })
    );
    // Caller callback is wrapped, not passed by identity — invoke to confirm chaining.
    const wrapped = vi.mocked(posthog.init).mock.calls[0]?.[1]?.loaded;
    wrapped?.(posthog);
    expect(loaded).toHaveBeenCalledWith(posthog);
    expect(posthog.register).toHaveBeenCalledWith({ app: "inkbook" });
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

  it("appends array.js to document.head when no existing script tags are present", () => {
    document
      .querySelectorAll("script")
      .forEach((node) => node.remove());
    delete (window as PostHogWindow).posthog;

    const appendSpy = vi.spyOn(document.head, "appendChild");
    const client = ensurePostHogStub(window as PostHogWindow, document);
    client.init("phc_test_unit_key", getPostHogInitConfig(DEFAULT_POSTHOG_HOST));

    expect(appendSpy).toHaveBeenCalled();
    const script = document.querySelector(
      'script[data-posthog="array"]'
    ) as HTMLScriptElement | null;
    expect(script).not.toBeNull();
    expect(script?.parentNode).toBe(document.head);
    appendSpy.mockRestore();
  });
});

describe("conversion events + privacy-safe identify (zero PII)", () => {
  beforeEach(() => {
    delete (window as PostHogWindow).posthog;
    __clearPostHogEventQueueForTests();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        hostname: "www.ink-book.com",
        pathname: "/",
      },
    });
  });

  afterEach(() => {
    delete (window as PostHogWindow).posthog;
    __clearPostHogEventQueueForTests();
  });

  function mockClient(): PostHogClient {
    const client: PostHogClient = {
      init: vi.fn(),
      register: vi.fn(),
      capture: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
    };
    (window as PostHogWindow).posthog = client;
    return client;
  }

  it("captures core conversion events with zero PII payloads", () => {
    const client = mockClient();

    captureArtistSearchFiltered({
      filter_key: "chip",
      filter_value: "Realism",
      filter_kind: "style",
      result_count: 3,
    });
    captureArtistProfileViewed({ slug: "miguel", id: "uuid-1" });
    captureBookingRequestStarted({ slug: "miguel" });
    captureBookingRequestSubmitted({ slug: "miguel", id: "uuid-1" });
    captureArtistSignupStarted();
    captureArtistSignupSubmitted();

    expect(client.capture).toHaveBeenCalledWith(
      "artist_search_filtered",
      expect.objectContaining({
        app: "inkbook",
        filter_key: "chip",
        filter_value: "Realism",
        filter_kind: "style",
        result_count: 3,
      })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "artist_profile_viewed",
      expect.objectContaining({
        app: "inkbook",
        artist_slug: "miguel",
        artist_id: "uuid-1",
      })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "booking_request_started",
      expect.objectContaining({ artist_slug: "miguel", app: "inkbook" })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "booking_request_submitted",
      expect.objectContaining({
        artist_slug: "miguel",
        artist_id: "uuid-1",
        app: "inkbook",
      })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "artist_signup_started",
      expect.objectContaining({ app: "inkbook" })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "artist_signup_submitted",
      expect.objectContaining({ app: "inkbook" })
    );

    for (const [, props] of vi.mocked(client.capture!).mock.calls) {
      const keys = Object.keys(props ?? {});
      expect(keys).not.toEqual(
        expect.arrayContaining([
          "email",
          "name",
          "phone",
          "password",
          "notes",
          "message",
        ])
      );
      expect(JSON.stringify(props)).not.toMatch(/@/);
    }
  });

  it("refuses free-text search filters that are not known safe chips", () => {
    const client = mockClient();
    captureArtistSearchFiltered({
      filter_key: "text",
      filter_value: "miguel@example.com",
    });
    expect(client.capture).not.toHaveBeenCalled();

    captureArtistSearchFiltered({
      filter_key: "chip",
      filter_value: POSTHOG_SAFE_SEARCH_CHIPS[0],
      filter_kind: "city",
    });
    expect(client.capture).toHaveBeenCalledOnce();
  });

  it("identify uses opaque id only and returns true only when delivered", () => {
    const client = mockClient();
    expect(identifyPostHogUser("  user-uuid-abc  ")).toBe(true);
    expect(client.identify).toHaveBeenCalledWith("user-uuid-abc");
    expect(identifyPostHogUser("")).toBe(false);
    expect(identifyPostHogUser("   ")).toBe(false);
    expect(client.identify).toHaveBeenCalledTimes(1);

    resetPostHogUser();
    expect(client.reset).toHaveBeenCalledOnce();
  });

  it("identify returns false when posthog is missing (do not cache)", () => {
    expect(identifyPostHogUser("opaque-user-uuid")).toBe(false);
  });

  it("queues mount-time conversion events until flush after init", () => {
    expect(shouldQueuePreInitPostHogEvent(window as PostHogWindow)).toBe(true);

    expect(capturePostHogEvent("artist_signup_started")).toBe(false);
    expect(
      capturePostHogEvent("artist_profile_viewed", {
        artist_slug: "miguel",
      })
    ).toBe(false);
    expect(__getPostHogEventQueueLengthForTests()).toBe(2);

    const client = mockClient();
    expect(flushPostHogEventQueue()).toBe(2);
    expect(__getPostHogEventQueueLengthForTests()).toBe(0);
    expect(client.capture).toHaveBeenCalledWith(
      "artist_signup_started",
      expect.objectContaining({ app: "inkbook" })
    );
    expect(client.capture).toHaveBeenCalledWith(
      "artist_profile_viewed",
      expect.objectContaining({
        app: "inkbook",
        artist_slug: "miguel",
      })
    );
    expect(flushPostHogEventQueue()).toBe(0);
  });

  it("does not queue on non-production hosts or fully excluded routes", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "localhost", pathname: "/signup" },
    });
    expect(shouldQueuePreInitPostHogEvent(window as PostHogWindow)).toBe(false);
    expect(capturePostHogEvent("artist_signup_started")).toBe(false);
    expect(__getPostHogEventQueueLengthForTests()).toBe(0);

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        hostname: "www.ink-book.com",
        pathname: "/admin/studio",
      },
    });
    expect(shouldQueuePreInitPostHogEvent(window as PostHogWindow)).toBe(false);
    expect(capturePostHogEvent("artist_profile_viewed")).toBe(false);
    expect(__getPostHogEventQueueLengthForTests()).toBe(0);
  });

  it("bounds the pre-init queue by dropping the oldest events", () => {
    for (let i = 0; i < POSTHOG_EVENT_QUEUE_MAX + 3; i++) {
      capturePostHogEvent(`queued_${i}`);
    }
    expect(__getPostHogEventQueueLengthForTests()).toBe(POSTHOG_EVENT_QUEUE_MAX);

    const client = mockClient();
    flushPostHogEventQueue();
    const events = vi.mocked(client.capture!).mock.calls.map(([name]) => name);
    expect(events[0]).toBe("queued_3");
    expect(events).toHaveLength(POSTHOG_EVENT_QUEUE_MAX);
    expect(events).not.toContain("queued_0");
  });

  it("capture helpers fail open when posthog is missing", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, hostname: "localhost", pathname: "/" },
    });
    expect(() => capturePostHogEvent("noop")).not.toThrow();
    expect(() => identifyPostHogUser("x")).not.toThrow();
    expect(() => resetPostHogUser()).not.toThrow();
    expect(() => captureArtistProfileViewed({ slug: "" })).not.toThrow();
    expect(() => captureBookingRequestStarted({ slug: "  " })).not.toThrow();
    expect(() => captureBookingRequestSubmitted({ slug: "" })).not.toThrow();
    expect(__getPostHogEventQueueLengthForTests()).toBe(0);
  });
});
