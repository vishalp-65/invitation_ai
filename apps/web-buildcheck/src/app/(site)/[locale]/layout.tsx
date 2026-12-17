import { notFound } from 'next/navigation';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { RootDocument, rootMetadata, rootViewport } from '@/components/layout/root-document';
import { siteMessages } from '@/i18n/client-messages';
import { isSiteLocale, SITE_LOCALES } from '@/i18n/site';

export const metadata = rootMetadata;
export const viewport = rootViewport;

export function generateStaticParams() {
  return SITE_LOCALES.map((locale) => ({ locale }));
}

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

/**
 * Marketing pages. The language comes from the URL (the proxy maps `/x` to `/en/x`), never from a
 * cookie, so these pages are built ahead of time and served from the CDN.
 */
export default async function SiteLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isSiteLocale(locale)) notFound();
  setRequestLocale(locale);
  const [t, messages] = await Promise.all([getTranslations('common'), getMessages()]);
  return (
    <RootDocument locale={locale} skipLabel={t('skipToContent')}>
      <AppShell messages={siteMessages(messages)}>{children}</AppShell>
    </RootDocument>
  );
}
