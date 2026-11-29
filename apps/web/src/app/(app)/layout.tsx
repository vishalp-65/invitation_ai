import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { RootDocument, rootMetadata, rootViewport } from '@/components/layout/root-document';

export const metadata = rootMetadata;
export const viewport = rootViewport;

/** The app (dashboard, editor, create, sign-in, admin): rendered per request, language from the cookie. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations('common');
  return (
    <RootDocument locale={locale} skipLabel={t('skipToContent')}>
      <AppShell>{children}</AppShell>
    </RootDocument>
  );
}
