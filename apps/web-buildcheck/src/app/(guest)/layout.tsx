import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { RootDocument, rootMetadata, rootViewport } from '@/components/layout/root-document';

export const metadata = rootMetadata;
export const viewport = rootViewport;

/**
 * Guest pages (invitation websites, short links, builder preview): lean on purpose, so guests on
 * cheap phones never download the app's providers. Language from the visitor's cookie.
 */
export default async function GuestLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations('common');
  return (
    <RootDocument guest locale={locale} skipLabel={t('skipToContent')}>
      {children}
    </RootDocument>
  );
}
