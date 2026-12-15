import type { ApiErrorBody } from '@cardai/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Feature the user must buy to continue, if the API said so. */
  get requiredFeature(): string | undefined {
    return (this.details as { feature?: string } | undefined)?.feature;
  }
}

/** `ended`: the server says the session is over (sign in again). `failed`: offline / server trouble, try later. */
type RefreshOutcome = 'ok' | 'ended' | 'failed';

/** Fired on window when a signed-in user's session really ended (not a network blip). */
export const SESSION_ENDED_EVENT = 'noyta:session-ended';

let refreshing: Promise<RefreshOutcome> | null = null;
let lastRefreshAt = Date.now();
let signedIn: () => boolean = () => false;
/** Access tokens last 1 hour; renew with a wide margin so a request never has to hit a 401 first. */
const RENEW_AFTER_MS = 40 * 60_000;
/** Waits between refresh attempts when the network or server is having trouble. */
const RETRY_DELAYS_MS = [1_000, 3_000, 8_000];

async function refreshOnce(): Promise<RefreshOutcome> {
  try {
    const r = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    if (r.ok) return 'ok';
    return r.status === 401 || r.status === 403 ? 'ended' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * Renews the access token from the refresh cookie (60 days, sliding). One attempt at a time per
 * tab; network errors, rate limits and 5xx are retried, because none of them mean "signed out".
 */
export function refreshSession(): Promise<RefreshOutcome> {
  refreshing ??= (async () => {
    let out = await refreshOnce();
    for (const wait of RETRY_DELAYS_MS) {
      if (out !== 'failed') break;
      await new Promise((r) => setTimeout(r, wait));
      out = await refreshOnce();
    }
    if (out === 'ok') lastRefreshAt = Date.now();
    if (out === 'ended' && signedIn() && typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    return out;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * Keeps a signed-in session fresh in the background: renews the access token well before it
 * lapses, and straight away when a long-idle tab comes back, the network returns, or the page is
 * restored from the back/forward cache (timers are throttled or frozen meanwhile).
 * Returns a cleanup function.
 */
export function startSessionKeeper(isSignedIn: () => boolean): () => void {
  signedIn = isSignedIn;
  const tick = () => {
    if (document.visibilityState === 'visible' && navigator.onLine !== false && isSignedIn() && Date.now() - lastRefreshAt >= RENEW_AFTER_MS) void refreshSession();
  };
  const timer = setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
  window.addEventListener('pageshow', tick);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('online', tick);
    window.removeEventListener('pageshow', tick);
  };
}

/**
 * Sign-in steps whose 401 means "wrong code / not signed in", never "access token lapsed".
 * Everything else under /auth (me, sessions, logout-all) is an ordinary signed-in call: a 401
 * there renews the token first, so a returning user is not shown as signed out when it lapses.
 */
const NO_REFRESH = /^\/auth\/(refresh|logout$|otp\/|google|providers)/;

/**
 * The raw Response for an API call (for blobs / downloads): same cookies and one transparent
 * session refresh on 401 as `api()`, without parsing the body.
 */
export async function apiFetch(path: string, init: RequestInit & { json?: unknown } = {}, retried = false): Promise<Response> {
  const { json, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...rest.headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 401 && !retried && !NO_REFRESH.test(path)) {
    const out = await refreshSession();
    // Could not reach the server to renew: say so, rather than looking signed out.
    if (out === 'failed') throw new ApiError(503, 'Connection problem. Check your internet and try again.');
    // Retry even when our refresh lost: another tab may have just rotated the shared cookies.
    return apiFetch(path, init, true);
  }
  return res;
}

/**
 * Browser-side API client. Same-origin (/api is rewritten to the API server), cookie auth,
 * transparently refreshes the short-lived access token once on 401.
 */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const res = await apiFetch(path, init);
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch (e) {
    // A proxy in front of the API answers with HTML or plain text: the status says what happened.
    if (res.ok) throw e;
  }
  if (!res.ok) {
    const err = body as Partial<ApiErrorBody> | undefined;
    throw new ApiError(res.status, err?.message ?? 'Something went wrong', err?.details);
  }
  return body as T;
}
