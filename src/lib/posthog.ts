/**
 * Lightweight PostHog helpers for inkbook.
 * No npm dependency — the browser snippet loads at runtime when a key is set.
 */

export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

export const POSTHOG_APP_PROPERTY = { app: "inkbook" } as const;

/** Exact roots (and anything under them) where PostHog must never capture. */
export const POSTHOG_EXCLUDED_ROOTS = [
  "/admin",
  "/dashboard",
  "/login",
  "/signup",
  "/onboarding",
  "/welcome",
] as const;

export type PostHogInitConfig = {
  api_host: string;
  autocapture: true;
  capture_pageview: true;
  capture_pageleave: true;
  enable_heatmaps: true;
  session_recording: { maskAllInputs: true };
  /** Invoked once array.js has replaced the stub with the real SDK. */
  loaded?: (client: PostHogClient) => void;
};

/** Minimal surface we use from the PostHog browser SDK / stub. */
export type PostHogClient = {
  init: (key: string, config: PostHogInitConfig) => void;
  register: (props: Record<string, string>) => void;
  capture?: (event: string, properties?: Record<string, unknown>) => void;
  stopSessionRecording?: () => void;
  startSessionRecording?: () => void;
  opt_out_capturing?: () => void;
  opt_in_capturing?: () => void;
  has_opted_out_capturing?: () => boolean;
  __loaded?: boolean;
};

export type PostHogWindow = Window & {
  posthog?: PostHogClient;
};

/**
 * True for excluded private/auth routes: exact match or prefix + `/`.
 * Query/hash are ignored. Trailing slashes (except `/`) are normalized away.
 */
export function isPostHogExcludedPath(pathname: string): boolean {
  const withoutQuery = pathname.split("?")[0] ?? "";
  const withoutHash = withoutQuery.split("#")[0] ?? "";
  const path =
    withoutHash.length > 1 && withoutHash.endsWith("/")
      ? withoutHash.slice(0, -1)
      : withoutHash || "/";

  return POSTHOG_EXCLUDED_ROOTS.some(
    (root) => path === root || path.startsWith(`${root}/`)
  );
}

/**
 * Resolve the public PostHog key.
 * Pass the value explicitly from the client component as
 * `process.env.NEXT_PUBLIC_POSTHOG_KEY` so Next.js can inline it at build time.
 */
export function resolvePostHogKey(
  key: string | undefined = process.env.NEXT_PUBLIC_POSTHOG_KEY
): string | undefined {
  const trimmed = key?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Resolve the PostHog API host (defaults to US cloud).
 * Pass `process.env.NEXT_PUBLIC_POSTHOG_HOST` from the client for inlining.
 */
export function resolvePostHogHost(
  host: string | undefined = process.env.NEXT_PUBLIC_POSTHOG_HOST
): string {
  const trimmed = host?.trim();
  return trimmed || DEFAULT_POSTHOG_HOST;
}

export function getPostHogInitConfig(
  apiHost: string = DEFAULT_POSTHOG_HOST
): PostHogInitConfig {
  return {
    api_host: apiHost,
    autocapture: true,
    capture_pageview: true,
    capture_pageleave: true,
    enable_heatmaps: true,
    session_recording: { maskAllInputs: true },
  };
}

export function shouldLoadPostHog(
  pathname: string,
  key: string | undefined
): boolean {
  return Boolean(key) && !isPostHogExcludedPath(pathname);
}

/**
 * Apply capture policy for the current route after PostHog is available.
 * On excluded routes: stop session recording and opt out of capturing.
 * On public routes: always opt back in and resume recording.
 *
 * Do not gate the public branch on `has_opted_out_capturing()` — the loading
 * stub only enqueues that call and returns `undefined`, and PostHog persists
 * opt-out across visits. Unconditional opt-in is a no-op when already in.
 */
export function applyPostHogRoutePolicy(
  posthog: PostHogClient,
  pathname: string
): void {
  if (isPostHogExcludedPath(pathname)) {
    posthog.stopSessionRecording?.();
    posthog.opt_out_capturing?.();
    return;
  }

  posthog.opt_in_capturing?.();
  posthog.startSessionRecording?.();
}

export function initializePostHogClient(
  posthog: PostHogClient,
  key: string,
  apiHost: string,
  loaded?: (client: PostHogClient) => void
): void {
  const config = getPostHogInitConfig(apiHost);
  if (loaded) {
    config.loaded = loaded;
  }
  posthog.init(key, config);
  posthog.register({ ...POSTHOG_APP_PROPERTY });
  posthog.__loaded = true;
}

type StubQueue = PostHogClient & {
  _i: unknown[];
  __SV: number;
  people: unknown[];
  push: (...items: unknown[]) => number;
};

/**
 * Install PostHog's lightweight browser stub and kick off array.js load.
 * If a mock `window.posthog` is already present (tests), returns it unchanged.
 */
export function ensurePostHogStub(
  win: PostHogWindow = window as PostHogWindow,
  doc: Document = document
): PostHogClient {
  if (win.posthog && typeof win.posthog.init === "function") {
    return win.posthog;
  }

  const methods = [
    "capture",
    "register",
    "register_once",
    "unregister",
    "identify",
    "alias",
    "set_config",
    "startSessionRecording",
    "stopSessionRecording",
    "sessionRecordingStarted",
    "opt_in_capturing",
    "opt_out_capturing",
    "has_opted_in_capturing",
    "has_opted_out_capturing",
    "clear_opt_in_out_capturing",
    "get_distinct_id",
    "get_session_id",
    "debug",
  ] as const;

  const stub = [] as unknown as StubQueue;
  stub._i = [];
  stub.__SV = 1;
  stub.people = [];

  const enqueue =
    (method: string) =>
    (...args: unknown[]) => {
      stub.push([method, ...args]);
    };

  for (const method of methods) {
    (stub as unknown as Record<string, unknown>)[method] = enqueue(method);
  }

  stub.init = (token, config) => {
    const script = doc.createElement("script");
    script.type = "text/javascript";
    script.crossOrigin = "anonymous";
    script.async = true;
    script.dataset.posthog = "array";
    script.src =
      config.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") +
      "/static/array.js";

    const first = doc.getElementsByTagName("script")[0];
    if (first?.parentNode) {
      first.parentNode.insertBefore(script, first);
    } else {
      (doc.head ?? doc.documentElement).appendChild(script);
    }

    stub._i.push([token, config]);
  };

  stub.register = enqueue("register") as PostHogClient["register"];

  win.posthog = stub;
  return stub;
}

/**
 * Bootstrap PostHog once for a public route. No-op if already initialized.
 * When a test (or host) already provided `window.posthog`, uses that client.
 */
export function bootstrapPostHog(
  key: string,
  apiHost: string,
  win: PostHogWindow = window as PostHogWindow,
  doc: Document = document,
  loaded?: (client: PostHogClient) => void
): PostHogClient {
  const client = ensurePostHogStub(win, doc);
  if (!client.__loaded) {
    initializePostHogClient(client, key, apiHost, loaded);
  }
  return client;
}
