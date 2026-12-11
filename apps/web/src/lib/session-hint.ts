/**
 * `cai_in` is a script-readable copy of "this browser may hold a session" (the real cookies are
 * httpOnly). The header reads it before asking `/auth/me`, so a logged-out visitor makes no auth
 * calls at all. It is a hint, never a credential: the proxy keeps it in step with cai_at / cai_s on
 * every page load, and sign-in / sign-out set and clear it straight away.
 */
export const SESSION_HINT_COOKIE = 'cai_in';
const MAX_AGE = 60 * 24 * 3600;

export function mayBeSignedIn(): boolean {
  if (typeof document === 'undefined') return true;
  return document.cookie.split('; ').some((c) => c.startsWith(`${SESSION_HINT_COOKIE}=`));
}

export function setSessionHint(on: boolean) {
  if (typeof document === 'undefined') return;
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = on ? `${SESSION_HINT_COOKIE}=1; path=/; max-age=${MAX_AGE}; samesite=lax${secure}` : `${SESSION_HINT_COOKIE}=; path=/; max-age=0`;
}
