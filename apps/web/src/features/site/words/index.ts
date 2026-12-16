/**
 * The guest page's own text (reply form, buttons, map, countdown…) in the languages that are not
 * written beside the English in the components: `t('English', 'हिन्दी')`. Keyed by the English text.
 * One file per language, so a guest only downloads the language of their invitation. A text that is
 * missing here (the themed layouts' jokes and labels) falls back to Hindi for Marathi, else English.
 */
export type SiteWords = Record<string, string>;

const FILES: Record<string, () => Promise<{ default: SiteWords }>> = {
  bn: () => import('./bn.json'),
  gu: () => import('./gu.json'),
  kn: () => import('./kn.json'),
  ml: () => import('./ml.json'),
  mr: () => import('./mr.json'),
  or: () => import('./or.json'),
  pa: () => import('./pa.json'),
  ta: () => import('./ta.json'),
  te: () => import('./te.json'),
  ur: () => import('./ur.json'),
};

/** Null for English and Hindi, whose text is in the components. */
export async function loadSiteWords(language: string): Promise<SiteWords | null> {
  return (await FILES[language]?.())?.default ?? null;
}

export type SiteT = (en: string, hi: string, vars?: Record<string, string | number>) => string;

export function siteT(language: string, words?: SiteWords | null): SiteT {
  const hindi = language === 'hi' || language === 'mr';
  return (en, hi, vars) => {
    const text = words?.[en] ?? (hindi ? hi : en);
    return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : text;
  };
}
