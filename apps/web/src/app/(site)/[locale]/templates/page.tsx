import type { CompactTemplate } from '@cardai/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GallerySkeleton } from '@/components/ui/skeletons';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { serverApi } from '@/lib/server-api';
import { TemplateGallery, type InitialTemplates } from './template-gallery';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

export const metadata: Metadata = {
  title: 'Wedding & festival invitation card designs',
  description: 'Browse wedding, griha pravesh, birthday, puja and nikah invitation designs as image cards, video invites and invitation websites. Preview any design free.',
  // Filters (?format=video, ?price=, ?type=) narrow the same gallery.
  alternates: { canonical: '/templates' },
};

/**
 * Every design, fetched on the server so the gallery is in the HTML (crawlers, link previews,
 * slow phones) rather than a "Loading designs…" placeholder. The gallery filters occasions in the
 * browser, so one list serves every ?type=. It is compact: built-ins travel as references and are
 * filled in from the bundle, which keeps the page payload small. Null when the API is unreachable:
 * the gallery then loads in the browser as before.
 */
async function initialTemplates(): Promise<InitialTemplates | null> {
  try {
    const { items } = await serverApi<{ items: CompactTemplate[] }>('/templates?compact=1', 300);
    return { eventType: undefined, items };
  } catch {
    return null;
  }
}

export default async function TemplatesPage({ params }: LocaleParams) {
  await enterLocale(params, EN_ONLY);
  const initial = await initialTemplates();
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 pb-20 pt-10 lg:px-12 lg:pt-12">
        <div className="max-w-4xl">
          <span className="kicker mb-3">Designs</span>
          <h1 className="text-4xl leading-tight tracking-tight lg:text-5xl">
            Invitation <span className="text-ink-soft">designs.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft">
            Image cards, video invites and invitation websites. One invitation makes all three, so pick what matters most to you now and change the rest any time.
          </p>
        </div>
        <Suspense fallback={<GallerySkeleton />}>
          <TemplateGallery initial={initial} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
