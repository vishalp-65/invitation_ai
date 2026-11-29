import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { isSiteLocale, type SiteLocale } from './site';

export type LocaleParams = { params: Promise<{ locale: string }> };

/**
 * First call in every page under app/(site)/[locale]: pins next-intl to the URL's language so
 * nothing below reads cookies or headers (which would make the page dynamic). Pass `only` for
 * pages that exist in fewer languages; any other language 404s (the proxy never routes there).
 */
export async function enterLocale(params: Promise<{ locale: string }>, only?: readonly SiteLocale[]): Promise<SiteLocale> {
  const { locale } = await params;
  if (!isSiteLocale(locale) || (only && !only.includes(locale))) notFound();
  setRequestLocale(locale);
  return locale;
}

export const EN_ONLY = ['en'] as const;
