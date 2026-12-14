import { BRAND } from '@cardai/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { breadcrumbSchema, Breadcrumbs } from '@/components/seo/breadcrumbs';
import { JsonLd } from '@/components/seo/json-ld';
import { DEFAULT_OG_IMAGE } from '@/components/seo/og';
import { LEGAL_DOCS, LEGAL_SLUGS, legalHref, type LegalSlug } from './content';
import { POLICY } from './policy';

const LINK_LABEL: Record<LegalSlug, string> = { about: 'About', contact: 'Contact', privacy: 'Privacy policy', terms: 'Terms of service', 'refund-policy': 'Refund policy' };

export function legalMetadata(slug: LegalSlug): Metadata {
  const d = LEGAL_DOCS[slug];
  const url = legalHref(slug);
  const title = `${d.title} · ${BRAND.name}`;
  return {
    title: d.title,
    description: d.description,
    alternates: { canonical: url },
    openGraph: { siteName: BRAND.name, type: 'website', locale: 'en_IN', url, title, description: d.description, images: [DEFAULT_OG_IMAGE] },
    twitter: { card: 'summary_large_image', title, description: d.description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/** About, contact and policy pages: plain text, a contents list and links to the others. No client JS of its own. */
export function LegalPage({ slug }: { slug: LegalSlug }) {
  const d = LEGAL_DOCS[slug];
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: LINK_LABEL[slug], href: legalHref(slug) },
  ];
  const isPolicy = slug === 'privacy' || slug === 'terms' || slug === 'refund-policy';
  const pageType = slug === 'about' ? 'AboutPage' : slug === 'contact' ? 'ContactPage' : 'WebPage';
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            breadcrumbSchema(crumbs),
            {
              '@type': pageType,
              '@id': `${BRAND.url}${legalHref(slug)}#page`,
              url: `${BRAND.url}${legalHref(slug)}`,
              name: d.title,
              description: d.description,
              inLanguage: 'en-IN',
              dateModified: POLICY.updated,
              isPartOf: { '@id': `${BRAND.url}/#site` },
              about: { '@id': `${BRAND.url}/#org` },
            },
          ],
        }}
      />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 pb-20 pt-10 lg:px-12 lg:pt-16">
        <Breadcrumbs items={crumbs} />
        <div className="grid gap-16 lg:grid-cols-12">
          <article className="max-w-3xl lg:col-span-8">
            <h1 className="display-md">{d.h1}</h1>
            {isPolicy && <p className="mt-4 font-mono text-xs text-ink-soft">Last updated {new Date(POLICY.updated).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
            <p className="mt-8 text-lg leading-relaxed text-ink-soft">{d.intro}</p>
            {d.sections.map((s) => (
              <section key={s.id} id={s.id} className="mt-12 scroll-mt-24">
                <h2 className="font-display text-2xl lg:text-3xl">{s.h2}</h2>
                {s.paras.map((p) => (
                  <p key={p.slice(0, 40)} className="mt-4 leading-relaxed text-ink-soft">
                    {p}
                  </p>
                ))}
                {s.list && (
                  <ul className="mt-4 list-disc space-y-2 pl-6 text-ink-soft">
                    {s.list.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </article>
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              {d.sections.length > 3 && (
                <nav aria-labelledby="toc-h" className="mb-10">
                  <h2 id="toc-h" className="font-mono text-xs text-ink-soft">
                    On this page
                  </h2>
                  <ol className="mt-4 space-y-2 text-sm touch:space-y-0">
                    {d.sections.map((s) => (
                      <li key={s.id}>
                        <a href={`#${s.id}`} className="hover:underline hover:underline-offset-4 touch:flex touch:min-h-10 touch:items-center">
                          {s.h2}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
              <h2 className="font-mono text-xs text-ink-soft">More from {BRAND.name}</h2>
              <ul className="mt-4 space-y-2 text-sm touch:space-y-0">
                {LEGAL_SLUGS.filter((x) => x !== slug).map((x) => (
                  <li key={x}>
                    <Link href={legalHref(x)} className="hover:underline hover:underline-offset-4 touch:flex touch:min-h-10 touch:items-center">
                      {LINK_LABEL[x]}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/faq" className="hover:underline hover:underline-offset-4 touch:flex touch:min-h-10 touch:items-center">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
