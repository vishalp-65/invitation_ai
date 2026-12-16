import { OCCASION_SLUGS } from '@/features/occasions/routes';

/**
 * Marketing pages carry their language in the URL: English at the root (`/wedding-invitation`),
 * Hindi under `/hi` (`/hi/wedding-invitation`). Internally every marketing page lives at
 * app/(site)/[locale]/…; the proxy rewrites unprefixed URLs to `/en/…`.
 *
 * A page gets a Hindi URL only once it has real Hindi copy: thin translated shells would compete
 * with the English page. Other UI languages (Tamil, Marathi…) apply in the app via the cookie.
 *
 * Kept tiny and copy-free: the edge proxy imports it.
 */
/**
 * First URL segments that are NOT marketing pages: app/(app), app/(guest), the RSS route and
 * generated files without an extension. Everything else is rewritten to app/(site)/[locale].
 * Keep in step with those folders.
 */
export const APP_SEGMENTS: ReadonlySet<string> = new Set([
  // app/(app)
  'admin', 'auth', 'builder', 'create', 'dashboard', 'designer', 'dev', 'editor', 'email', 'host', 'login', 'review', 'signup',
  // app/(guest) and other root routes
  'i', 's', 'preview', 'og', 'apple-icon', 'opengraph-image', 'icon', 'manifest',
]);
/** Is this browser path a marketing page (as opposed to the app or a guest page)? */
export const isSitePath = (pathname: string): boolean => !APP_SEGMENTS.has(pathname.split('/')[1] ?? '');

export const SITE_LOCALES = ['en', 'hi'] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];
export const DEFAULT_SITE_LOCALE: SiteLocale = 'en';

export const isSiteLocale = (v: unknown): v is SiteLocale => SITE_LOCALES.includes(v as SiteLocale);

/** Format pages that have their own Hindi copy (features/makers/content-hi.ts). */
export const HINDI_MAKER_SLUGS = ['shadi-card-maker', 'invitation-card-maker', 'video-invitation-maker', 'nyota-card-maker', 'e-invitation-card-maker'] as const;

const HINDI_PATHS: ReadonlySet<string> = new Set(['/', ...Object.values(OCCASION_SLUGS).map((s) => `/${s}`), ...HINDI_MAKER_SLUGS.map((s) => `/${s}`)]);

/** Unprefixed path ("/" or "/wedding-invitation") → does it have a Hindi page? */
export const hasHindi = (path: string): boolean => HINDI_PATHS.has(path);

/** Every unprefixed path with a Hindi page (sitemap, static params). */
export const hindiPaths = (): string[] => [...HINDI_PATHS];

/** The URL of `path` in `locale`, falling back to English where no Hindi page exists. */
export function localePath(path: string, locale: string): string {
  if (locale !== 'hi' || !hasHindi(path)) return path;
  return path === '/' ? '/hi' : `/hi${path}`;
}

/**
 * The address bar's path for a marketing page. English pages live at /en/x internally (the proxy
 * rewrites /x there), and usePathname() can return either form: the prerender sees "/en/templates",
 * the browser later "/templates". Anything rendered from the path must use this, or the server and
 * client markup differ and hydration fails (React error #418: the active nav dot on /templates).
 */
export function publicPath(pathname: string): string {
  return pathname.replace(/^\/en(?=\/|$)/, '') || '/';
}

/** "/hi/wedding-invitation" → { locale: 'hi', path: '/wedding-invitation' }; unprefixed → English. */
export function splitLocale(pathname: string): { locale: SiteLocale; path: string } {
  const m = /^\/(hi)(\/.*)?$/.exec(pathname);
  return m ? { locale: 'hi', path: m[2] || '/' } : { locale: 'en', path: pathname || '/' };
}

/** hreflang alternates for a page's metadata: en-IN, hi-IN (when it exists) and x-default. */
export function languageAlternates(path: string): Record<string, string> {
  return hasHindi(path) ? { 'en-IN': path, 'hi-IN': localePath(path, 'hi'), 'x-default': path } : {};
}

/** Metadata `alternates` for a marketing page: canonical to itself in its own language, plus hreflang. */
export function siteAlternates(path: string, locale: string) {
  return { canonical: localePath(path, locale), languages: languageAlternates(path) };
}
