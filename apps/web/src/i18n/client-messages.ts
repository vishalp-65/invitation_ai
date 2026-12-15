import type { AbstractIntlMessages } from 'next-intl';

/**
 * Which translations each public page sends to the browser.
 *
 * Messages given to the client provider are written into the page's HTML. The whole file is 43 KB in
 * English and over 130 KB in Indian scripts, nearly all of it editor and dashboard text, so
 * marketing pages send only what their client components read. Server components are not limited by
 * this: they translate before the HTML is made.
 *
 * `npm run check:messages` (part of lint) follows the imports of every public page and fails when a
 * client component there reads something that is not listed here.
 */
export const SITE_NAMESPACES = ['common', 'nav'];
/** Text-keyed strings (see useL) of the shell: the "you were signed out" notice. Keys as in messages.ui. */
export const SITE_UI_KEYS = ['You were signed out', 'Sign in again to pick up where you left off․', 'Sign in'];
/** The design gallery: search, filters and the preview dialog. `ui` is every text-keyed string. */
export const GALLERY_NAMESPACES = [...SITE_NAMESPACES, 'create', 'ui'];

const pick = (from: AbstractIntlMessages, keys: string[]): AbstractIntlMessages => Object.fromEntries(keys.filter((k) => k in from).map((k) => [k, from[k]!]));

/** For the layout of the marketing pages. */
export function siteMessages(all: AbstractIntlMessages): AbstractIntlMessages {
  return { ...pick(all, SITE_NAMESPACES), ui: pick((all.ui ?? {}) as AbstractIntlMessages, SITE_UI_KEYS) };
}

/** For a provider around the design gallery. */
export const galleryMessages = (all: AbstractIntlMessages) => pick(all, GALLERY_NAMESPACES);
