import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import type { ReactNode } from 'react';
import { RouteProgress } from '@/components/layout/route-progress';
import { Providers } from '@/components/providers';

/**
 * Everything the app (marketing, dashboard, editor, admin) needs around its pages: translations,
 * data fetching, toasts, tooltips and dialogs. Guest invitation pages don't use it.
 * `messages`: the translations to send to the browser; all of them when left out.
 */
export function AppShell({ messages, children }: { messages?: AbstractIntlMessages; children: ReactNode }) {
  return (
    <>
      <div className="ambient" aria-hidden />
      <RouteProgress />
      <NextIntlClientProvider messages={messages}>
        <Providers>{children}</Providers>
      </NextIntlClientProvider>
    </>
  );
}
