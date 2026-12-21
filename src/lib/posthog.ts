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

/**
 * Extra roots where `$exception` events must be dropped via `before_send`
 * (in addition to {@link POSTHOG_EXCLUDED_ROOTS}).
 */
export const POSTHOG_EXCEPTION_EXTRA_EXCLUDED_ROOTS = ["/api"] as const;

/** Property keys stripped from `$exception` payloads (case-insensitive). */
export const POSTHOG_EXCEPTION_PII_KEYS = [
  "email",
  "emails",
  "phone",
  "phone_number",
  "mobile",
  "ssn",
  "password",
  "passwd",
  "secret",
  "token",
  "access_token",
  "refresh_token",
  "authorization",
  "api_key",
  "credit_card",
  "card_number",
  "cvv",
  "address",
  "street",
  "zip",
  "postal_code",
  "first_name",
  "last_name",
  "full_name",
  "name",
  "dob",
  "date_of_birth",
] as const;

/** Known URL-bearing properties scrubbed of query strings and hashes. */
export const POSTHOG_EXCEPTION_URL_KEYS = [
  "$current_url",
  "$referrer",
  "$initial_referrer",
  "$session_entry_url",
  "$session_entry_referrer",
  "$exception_source",
] as const;

const EXCEPTION_PII_KEY_SET = new Set(
  POSTHOG_EXCEPTION_PII_KEYS.map((key) => key.toLowerCase())
);

export type PostHogCaptureResult = {
  event: string;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
};

export type PostHogInitConfig = {
  api_host: string;
  autocapture: true;
  capture_pageview: true;
  capture_pageleave: true;
  enable_heatmaps: true;
  capture_exceptions: true;
  session_recording: { maskAllInputs: true };
  before_send: (
    event: PostHogCaptureResult | null
  ) => PostHogCaptureResult | null;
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
 * Normalize a path or URL fragment for exclusion checks.
 * Query/hash are ignored. Trailing slashes (except `/`) are normalized away.
 */
export function normalizePostHogPath(pathname: string): string {
  const withoutQuery = pathname.split("?")[0];
  const withoutHash = withoutQuery.split("#")[0];
  const path =
    withoutHash.length > 1 && withoutHash.endsWith("/")
      ? withoutHash.slice(0, -1)
      : withoutHash || "/";
  return path;
}

function matchesExcludedRoots(
  path: string,
  roots: readonly string[]
): boolean {
  return roots.some(
    (root) => path === root || path.startsWith(`${root}/`)
  );
}

/**
 * True for excluded private/auth routes: exact match or prefix + `/`.
 * Query/hash are ignored. Trailing slashes (except `/`) are normalized away.
 */
export function isPostHogExcludedPath(pathname: string): boolean {
  return matchesExcludedRoots(
    normalizePostHogPath(pathname),
    POSTHOG_EXCLUDED_ROOTS
  );
}

/**
 * True when an `$exception` event should be dropped for the given path.
 * Includes every {@link POSTHOG_EXCLUDED_ROOTS} root plus `/api`.
 */
export function isPostHogExceptionExcludedPath(pathname: string): boolean {
  const path = normalizePostHogPath(pathname);
  return (
    matchesExcludedRoots(path, POSTHOG_EXCLUDED_ROOTS) ||
    matchesExcludedRoots(path, POSTHOG_EXCEPTION_EXTRA_EXCLUDED_ROOTS)
  );
}

/** Strip query string and hash from a URL or path-like string. */
export function stripUrlQueryAndHash(url: string): string {
  const withoutQuery = url.split("?")[0];
  return withoutQuery.split("#")[0];
}

function pathnameFromUrl(url: string): string | undefined {
  const cleaned = stripUrlQueryAndHash(url).trim();
  if (!cleaned) return undefined;
  try {
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(cleaned)) {
      return new URL(cleaned).pathname;
    }
  } catch {
    // Fall through to path-like handling.
  }
  return cleaned.startsWith("/") ? cleaned : undefined;
}

/**
 * Resolve the route path for an `$exception` event from properties / location.
 */
export function resolveExceptionPathname(
  properties: Record<string, unknown> | undefined,
  locationPathname?: string
): string {
  const pathnameProp = properties?.["$pathname"];
  if (typeof pathnameProp === "string" && pathnameProp.trim()) {
    return normalizePostHogPath(pathnameProp);
  }

  const currentUrl = properties?.["$current_url"];
  if (typeof currentUrl === "string") {
    const fromUrl = pathnameFromUrl(currentUrl);
    if (fromUrl) return normalizePostHogPath(fromUrl);
  }

  if (locationPathname) {
    return normalizePostHogPath(locationPathname);
  }

  if (typeof window !== "undefined" && window.location?.pathname) {
    return normalizePostHogPath(window.location.pathname);
  }

  return "/";
}

const EMAIL_IN_TEXT_RE =
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
/** Loose phone matcher for digits embedded in exception messages. */
const PHONE_IN_TEXT_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{2,4}[\s.-]?\d{2,4}(?:[\s.-]?\d{1,4})?/g;
/** Absolute or protocol-relative URLs that may carry query/hash. */
const URL_IN_TEXT_RE =
  /(?:https?:\/\/|\/\/)[^\s"'<>\\]+/gi;

const EXCEPTION_FRAME_URL_KEYS = ["filename", "abs_path", "url"] as const;

function looksLikePhone(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Redact emails/phones and strip query/hash from URLs embedded in free text
 * (exception messages / values).
 */
export function scrubExceptionMessageText(text: string): string {
  let scrubbed = text.replace(EMAIL_IN_TEXT_RE, "[REDACTED_EMAIL]");
  scrubbed = scrubbed.replace(PHONE_IN_TEXT_RE, (match) =>
    looksLikePhone(match) ? "[REDACTED_PHONE]" : match
  );
  scrubbed = scrubbed.replace(URL_IN_TEXT_RE, (match) =>
    stripUrlQueryAndHash(match)
  );
  return scrubbed;
}

function scrubPiiKeys(
  value: unknown,
  options: { preserveTopLevelToken?: boolean } = {}
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => scrubPiiKeys(item));
  }
  if (!value || typeof value !== "object") {
    return value;
  }

  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(input)) {
    const lower = key.toLowerCase();
    if (EXCEPTION_PII_KEY_SET.has(lower)) {
      // PostHog browser SDK requires top-level `token` (project key) for ingest.
      if (options.preserveTopLevelToken && lower === "token") {
        output[key] = nested;
      }
      continue;
    }
    // Nested objects never preserve SDK token — scrub application secrets fully.
    output[key] = scrubPiiKeys(nested);
  }
  return output;
}

function scrubExceptionFrames(frames: unknown): unknown {
  if (!Array.isArray(frames)) {
    return frames;
  }

  return frames.map((frame) => {
    if (!frame || typeof frame !== "object") {
      return frame;
    }
    const next = { ...(frame as Record<string, unknown>) };
    for (const key of EXCEPTION_FRAME_URL_KEYS) {
      const raw = next[key];
      if (typeof raw === "string") {
        next[key] = stripUrlQueryAndHash(raw);
      }
    }
    return next;
  });
}

/**
 * Deep-scrub `$exception_list`: message text PII + frame URL query/hash.
 */
export function scrubExceptionList(list: unknown): unknown {
  if (!Array.isArray(list)) {
    return list;
  }

  return list.map((entry) => {
    if (!entry || typeof entry !== "object") {
      return entry;
    }
    const next = { ...(entry as Record<string, unknown>) };
    if (typeof next.value === "string") {
      next.value = scrubExceptionMessageText(next.value);
    }
    const stacktrace = next.stacktrace;
    if (stacktrace && typeof stacktrace === "object") {
      const st = { ...(stacktrace as Record<string, unknown>) };
      if ("frames" in st) {
        st.frames = scrubExceptionFrames(st.frames);
      }
      next.stacktrace = st;
    }
    return next;
  });
}

/**
 * Scrub `$exception` payloads: strip URL query/hash, remove PII keys, and
 * deeply scrub `$exception_list` / `$exception_message`.
 */
export function scrubExceptionCapture(
  event: PostHogCaptureResult
): PostHogCaptureResult {
  const properties = {
    ...(scrubPiiKeys(event.properties ?? {}, {
      preserveTopLevelToken: true,
    }) as Record<string, unknown>),
  };

  for (const key of POSTHOG_EXCEPTION_URL_KEYS) {
    const raw = properties[key];
    if (typeof raw === "string") {
      properties[key] = stripUrlQueryAndHash(raw);
    }
  }

  if (typeof properties["$exception_message"] === "string") {
    properties["$exception_message"] = scrubExceptionMessageText(
      properties["$exception_message"]
    );
  }

  if ("$exception_list" in properties) {
    properties["$exception_list"] = scrubExceptionList(
      properties["$exception_list"]
    );
  }

  return {
    ...event,
    properties,
  };
}

/**
 * PostHog `before_send` hook: drop `$exception` on excluded routes and scrub
 * remaining exception payloads. Non-exception events pass through untouched.
 */
export function posthogBeforeSend(
  event: PostHogCaptureResult | null
): PostHogCaptureResult | null {
  if (!event || event.event !== "$exception") {
    return event;
  }

  const pathname = resolveExceptionPathname(event.properties);
  if (isPostHogExceptionExcludedPath(pathname)) {
    return null;
  }

  return scrubExceptionCapture(event);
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
    capture_exceptions: true,
    session_recording: { maskAllInputs: true },
    before_send: posthogBeforeSend,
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

/**
 * Register the InkBook app super property on the client.
 * Called both immediately after `init` (covers stub-queued events) and again
 * inside `loaded` once array.js replaces the stub with the real SDK — otherwise
 * early `$pageview` / autocapture can ship without `app: "inkbook"`.
 */
export function registerPostHogAppProperty(posthog: PostHogClient): void {
  posthog.register({ ...POSTHOG_APP_PROPERTY });
}

export function initializePostHogClient(
  posthog: PostHogClient,
  key: string,
  apiHost: string,
  loaded?: (client: PostHogClient) => void
): void {
  const config = getPostHogInitConfig(apiHost);
  // Always wrap `loaded` so `app` is re-registered after the real SDK boots,
  // even when the caller does not supply its own loaded callback.
  config.loaded = (client) => {
    registerPostHogAppProperty(client);
    loaded?.(client);
  };
  posthog.init(key, config);
  registerPostHogAppProperty(posthog);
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
