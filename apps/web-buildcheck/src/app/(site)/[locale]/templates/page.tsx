import { BRAND, type CompactTemplate } from '@cardai/shared';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { loadOffers } from '@/lib/offers-server';
import { StaticDesignGrid } from './static-design-grid';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { DEFAULT_OG_IMAGE } from '@/components/seo/og';
import { OCCASION_PAGES } from '@/features/occasions/content';
import { serverApi } from '@/lib/server-api';
import { TemplateGallery, type InitialTemplates } from './template-gallery';
import { galleryMessages } from '@/i18n/client-messages';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

const TITLE = 'Wedding & festival invitation card designs';
const DESCRIPTION = 'Browse wedding, griha pravesh, birthday, puja and nikah invitation designs as image cards, video invites and invitation websites. Preview any design free.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Filters (?format=video, ?price=, ?type=) narrow the same gallery.
  alternates: { canonical: '/templates' },
  // Listed explicitly: without it this page shared with no picture at all.
  openGraph: { siteName: BRAND.name, type: 'website', locale: 'en_IN', url: '/templates', title: `${TITLE} · ${BRAND.name}`, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: 'summary_large_image', title: `${TITLE} · ${BRAND.name}`, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

/** The gallery as a collection, pointing at each occasion's own design page (they carry the designs' images). */
function templatesJsonLd() {
  const url = `${BRAND.url}/templates`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', name: BRAND.name, url: BRAND.url },
        mainEntity: {
          '@type': 'ItemList',
          name: 'Invitation designs by occasion',
          itemListElement: OCCASION_PAGES.map((o, k) => ({ '@type': 'ListItem', position: k + 1, name: `${o.name.en} invitation designs`, url: `${BRAND.url}/${o.slug}` })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BRAND.url },
          { '@type': 'ListItem', position: 2, name: 'Invitation designs', item: url },
        ],
      },
    ],
  };
}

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
  const [initial, { designs }, messages] = await Promise.all([initialTemplates(), loadOffers(), getMessages()]);
  return (
    <>
      <JsonLd data={templatesJsonLd()} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 pb-20 pt-6 sm:pt-10 lg:px-12 lg:pt-12">
        <div className="max-w-4xl">
          <span className="kicker mb-3 max-sm:hidden">Designs</span>
          <h1 className="text-3xl leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            Invitation <span className="text-ink-soft">designs.</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft sm:mt-3 sm:text-base">
            Image cards, video invites and invitation websites. One invitation makes all three, so pick what matters most to you now and change the rest any time.
          </p>
        </div>
        <Suspense fallback={<StaticDesignGrid items={initial?.items ?? null} hidden={designs.hiddenTemplates} />}>
          <NextIntlClientProvider messages={galleryMessages(messages)}>
            <TemplateGallery initial={initial} />
          </NextIntlClientProvider>
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
