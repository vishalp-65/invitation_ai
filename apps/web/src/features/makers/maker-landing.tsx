import { BRAND } from '@cardai/shared';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { AltLanguageLink } from '@/components/seo/alt-language-link';
import { breadcrumbSchema, Breadcrumbs } from '@/components/seo/breadcrumbs';
import { FaqList } from '@/components/seo/faq-list';
import { JsonLd } from '@/components/seo/json-ld';
import { CardShot } from '@/components/studio/primitives';
import { ButtonLink } from '@/components/ui/button';
import { DEFAULT_OG_IMAGE } from '@/components/seo/og';
import { postBySlug, postHref } from '@/features/blog';
import { OCCASION_PAGES } from '@/features/occasions/content';
import { designsFor } from '@/features/occasions/designs';
import { occasionHref } from '@/features/occasions/routes';
import { localePath, siteAlternates, type SiteLocale } from '@/i18n/site';
import { MAKER_PAGES, makerBySlug, makerHref, type MakerPage, type MakerSlug } from './content';
import { MAKER_PAGES_HI } from './content-hi';
import { MAKER_UI } from './ui';

/** The page copy in `locale`, or undefined when that language has no version of the page. */
export function makerPage(slug: string, locale: SiteLocale): MakerPage | undefined {
  return locale === 'hi' ? MAKER_PAGES_HI[slug as MakerSlug] : makerBySlug(slug);
}

/** Shared `metadata` for a maker page; og:image falls back to the site's default. */
export function makerMetadata(slug: MakerSlug, locale: SiteLocale = 'en'): Metadata {
  const m = makerPage(slug, locale);
  if (!m) return {};
  const hi = locale === 'hi';
  const url = localePath(makerHref(slug), locale);
  const title = `${m.title} · ${BRAND.name}`;
  return {
    title: m.title,
    description: m.description,
    keywords: m.keywords,
    alternates: siteAlternates(makerHref(slug), locale),
    openGraph: { siteName: BRAND.name, type: 'website', locale: hi ? 'hi_IN' : 'en_IN', alternateLocale: [hi ? 'en_IN' : 'hi_IN'], url, title, description: m.description, images: [DEFAULT_OG_IMAGE] },
    twitter: { card: 'summary_large_image', title, description: m.description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Landing page for one format / intent ("invitation card maker", "free invitation video"...).
 * A server component with no client JS of its own: copy, real designs, steps, FAQ, and links into
 * the occasion pages and guides so link equity flows both ways.
 */
export async function MakerLanding({ slug, locale = 'en' }: { slug: MakerSlug; locale?: SiteLocale }) {
  const m = makerPage(slug, locale);
  if (!m) notFound();
  const hi = locale === 'hi';
  const ui = MAKER_UI[locale];
  const designs = await pageDesigns(m);
  const guides = m.guides.map(postBySlug).filter((p) => p !== undefined);
  const crumbs = [
    { name: ui.home, href: localePath('/', locale) },
    { name: ui.hub, href: '/invitation-maker' },
    { name: m.label, href: localePath(makerHref(slug), locale) },
  ];
  // Other formats, each in this page's language where it has one.
  const others = MAKER_PAGES.filter((o) => o.slug !== slug).map((o) => ({ href: localePath(makerHref(o.slug), locale), label: makerPage(o.slug, locale)?.label ?? o.label }));

  return (
    <>
      <JsonLd data={structuredData(m, locale, crumbs, designs.map((d) => d.id))} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 pb-20 pt-10 lg:px-12 lg:pt-16">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumbs items={crumbs} className="" />
          <AltLanguageLink path={makerHref(slug)} locale={locale} />
        </div>

        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="kicker mb-8">{m.label}</span>
            <h1 className="display-md max-w-3xl">{m.h1}</h1>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ink-soft">{m.intro}</p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={m.cta.href} size="lg">
                {m.cta.label}
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="/templates" size="lg" variant="line">
                {ui.allDesigns}
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-ink-soft">{ui.freeLine}</p>
          </div>
          {designs.length >= 3 && (
            <div className="relative hidden h-[460px] lg:col-span-5 lg:block">
              {designs.slice(0, 3).map((d, k) => (
                <CardShot
                  key={d.id}
                  id={d.id}
                  alt={ui.designAlt(d.family?.name ?? d.name)}
                  sizes="240px"
                  className={
                    [
                      'absolute left-[6%] top-10 w-[42%] max-w-[220px] -rotate-[8deg] border border-hairline',
                      'absolute left-1/2 top-0 z-10 w-[46%] max-w-[240px] -translate-x-1/2 border border-hairline',
                      'absolute right-[6%] top-10 w-[42%] max-w-[220px] rotate-[8deg] border border-hairline',
                    ][k]
                  }
                />
              ))}
            </div>
          )}
        </section>

        <section className="mt-20 lg:mt-28" aria-labelledby="get-h">
          <h2 id="get-h" className="sr-only">{ui.whatYouGet}</h2>
          <div className="grid divide-y divide-hairline border-y border-hairline sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {m.features.map(([h, d]) => (
              <div key={h} className="py-8 lg:px-8 lg:first:pl-0">
                <h3 className="font-display text-2xl">{h}</h3>
                <p className="mt-2 text-ink-soft">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-20 lg:mt-28" aria-labelledby="how-h">
          <h2 id="how-h" className="display-md max-w-3xl">
            {ui.howItWorks}
          </h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {m.steps.map(([h, d], k) => (
              <li key={h} className="border-t border-ink pt-6">
                <span className="font-mono text-xs text-ink-soft">{String(k + 1).padStart(2, '0')}</span>
                <h3 className="mt-3 font-display text-2xl">{h}</h3>
                <p className="mt-2 text-ink-soft">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {designs.length > 3 && (
          <section className="mt-20 lg:mt-28" aria-labelledby="designs-h">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 id="designs-h" className="display-md max-w-3xl">
                {ui.designsToStart}
              </h2>
              <Link href="/templates" className="tap-pad group inline-flex items-center gap-2 font-mono text-sm text-ink-soft hover:text-ink">
                {ui.allDesignsShort}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
            <ul className="template-grid mt-10">
              {designs.slice(0, 8).map((d) => (
                <li key={d.id} className="template-tile min-w-0">
                  <Link href={`/create?template=${d.id}`} className="group block">
                    <div className="template-card">
                      <CardShot
                        id={d.id}
                        alt={ui.designAlt(d.family?.name ?? d.name)}
                        sizes="(max-width: 640px) 45vw, 200px"
                        className="w-full"
                      />
                    </div>
                    <span className="mt-2.5 block truncate text-sm">{d.family?.name ?? d.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-20 grid gap-16 lg:mt-28 lg:grid-cols-12">
          <article className="max-w-3xl lg:col-span-8">
            {m.sections.map((s) => (
              <section key={s.id} id={s.id} className="mb-14">
                <h2 className="font-display text-3xl lg:text-4xl">{s.h2}</h2>
                {s.paras.map((p) => (
                  <p key={p.slice(0, 32)} className="mt-5 text-lg leading-relaxed text-ink-soft">
                    {p}
                  </p>
                ))}
                {s.list && (
                  <ul className="mt-5 list-disc space-y-2 pl-6 text-lg text-ink-soft">
                    {s.list.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </article>
          {guides.length > 0 && (
            <aside className="lg:col-span-4" aria-labelledby="guides-h">
              <h2 id="guides-h" className="font-mono text-xs text-ink-soft">
                {ui.guides}
              </h2>
              <ul className="mt-6 space-y-6">
                {guides.map((g) => (
                  <li key={g.slug} className="border-t border-hairline pt-4">
                    <Link href={postHref(g)} className="font-display text-xl leading-snug hover:underline hover:decoration-ink/30 hover:underline-offset-4">
                      {g.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>

        <section className="mt-6" aria-labelledby="occ-h">
          <h2 id="occ-h" className="display-md max-w-3xl">
            {ui.everyOccasion}
          </h2>
          <ul className="mt-10 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {m.occasions.map((type) => {
              const o = OCCASION_PAGES.find((p) => p.type === type);
              if (!o) return null;
              return (
                <li key={type} className="bg-paper">
                  <Link href={localePath(occasionHref(type), locale)} className="block p-6 hover:bg-ink/[0.03]">
                    {hi ? `${o.name.hi} निमंत्रण` : `${o.name.en} invitation`}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="faq" className="mt-20 grid gap-12 lg:mt-28 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="kicker mb-8">FAQ</span>
            <h2 className="display-md">{ui.questions}</h2>
          </div>
          <div className="lg:col-span-7">
            <FaqList items={m.faq} />
          </div>
        </section>

        <section className="mt-20 border-t border-hairline pt-12 lg:mt-28" aria-labelledby="more-h">
          <h2 id="more-h" className="font-mono text-xs text-ink-soft">
            {ui.moreWays}
          </h2>
          <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-lg">
            {others.map((o) => (
              <li key={o.href}>
                <Link href={o.href} className="tap-pad underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
                  {o.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-16 flex flex-col items-start gap-6 rounded-[var(--radius-card)] border border-hairline p-8 sm:flex-row sm:items-center sm:justify-between lg:p-12">
            <p className="font-display text-3xl lg:text-4xl">{ui.ready}</p>
            <ButtonLink href={m.cta.href} size="lg">
              {m.cta.label}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function structuredData(m: MakerPage, locale: SiteLocale, crumbs: Array<{ name: string; href: string }>, designIds: string[]) {
  const url = `${BRAND.url}${localePath(makerHref(m.slug), locale)}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: m.title,
        description: m.description,
        keywords: m.keywords.join(', '),
        inLanguage: locale === 'hi' ? 'hi-IN' : 'en-IN',
        isPartOf: { '@id': `${BRAND.url}/#site` },
        about: { '@id': `${url}#app` },
        ...(designIds.length ? { image: designIds.slice(0, 3).map((id) => `${BRAND.url}/showcase/${id}.jpg`) } : {}),
      },
      {
        '@type': 'WebApplication',
        '@id': `${url}#app`,
        name: `${BRAND.name} ${m.label}`,
        url,
        description: m.description,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (web browser)',
        inLanguage: ['en-IN', 'hi-IN'],
        publisher: { '@id': `${BRAND.url}/#org` },
        offers: { '@type': 'Offer', priceCurrency: 'INR', price: 0, description: MAKER_UI[locale].offer },
      },
      {
        '@type': 'HowTo',
        name: m.h1,
        step: m.steps.map(([name, text], k) => ({ '@type': 'HowToStep', position: k + 1, name, text })),
      },
      breadcrumbSchema(crumbs),
      {
        '@type': 'FAQPage',
        url,
        mainEntity: m.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };
}

async function pageDesigns(m: MakerPage) {
  if (m.designTag) return (await designsFor(m.designType, 200)).filter((t) => hasLook(t, m.designTag!)).slice(0, 8);
  if (!m.moreDesignTypes) return designsFor(m.designType, 8);
  const perType = await Promise.all([m.designType, ...m.moreDesignTypes].map((type) => designsFor(type, 2)));
  // First design of each occasion, then the second, so the fanned hero cards show different ones.
  const mixed = [0, 1].flatMap((k) => perType.flatMap((list) => list[k] ?? []));
  return [...new Map(mixed.map((t) => [t.id, t])).values()].slice(0, 8);
}

/** A design carries a look (e.g. "caricature") in its tags or its declared styles. */
function hasLook(t: { tags?: readonly string[]; styles?: readonly string[] }, look: string): boolean {
  return Boolean(t.tags?.includes(look) || t.styles?.includes(look));
}
