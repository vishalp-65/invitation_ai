import { BRAND, customPlans, formatINR, FREE_PLAN, type ActiveOffersDto, type PricedProduct, type ProductCode } from '@cardai/shared';
import { clsx } from 'clsx';
import { Check, ChevronDown, Minus } from 'lucide-react';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { DEFAULT_OG_IMAGE } from '@/components/seo/og';
import { ButtonLink } from '@/components/ui/button';
import { loadOffers } from '@/lib/offers-server';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

const TITLE = 'Pricing: invitation card, video & website plans';
const DESCRIPTION =
  'Make and share invitations free. Pay once per event for an HD card, a WhatsApp video invite or an RSVP website. No subscription; UPI, cards and wallets.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/pricing' },
  openGraph: { siteName: BRAND.name, type: 'website', locale: 'en_IN', url: '/pricing', title: `${TITLE} · ${BRAND.name}`, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: 'summary_large_image', title: `${TITLE} · ${BRAND.name}`, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const FREE = [
  'Every design, with a live preview',
  `${FREE_PLAN.images} image cards and ${FREE_PLAN.videos} video invite, with a small watermark`,
  `Invitation website with a short link, in full for the first ${FREE_PLAN.siteVisitors} people`,
  'Personal links for up to 25 guests',
  'AI wording in 12 languages',
];

/**
 * Three choices only: Free, one thing (card, video or website), or everything. Royale and the add-ons
 * are offered inside the invitation when they are needed, and listed here folded away for reference.
 */
const SINGLES: ProductCode[] = ['card', 'video', 'website'];
const COMPLETE: ProductCode = 'combo';
const LATER = ['website_royale', 'royale_upgrade', 'print', 'site_year', 'ai_clip', 'ai_backgrounds'] as const;

/** One line per single, in the customer's words (the long description lives in the comparison). */
const SINGLE_LINE: Partial<Record<ProductCode, string>> = {
  card: 'HD card and PDF, no watermark',
  video: 'HD video with music, no watermark',
  website: 'Website with RSVP, guest links, music',
};

/** Shown in "Questions" and sent as FAQPage schema, so the two never drift apart. */
const PRICING_FAQ: Array<[string, string]> = [
  ['Is it a subscription?', 'No. You pay once for one event, and edits stay free until the event.'],
  ['What does the free plan include?', `You can make your card, video and website and share them for free. Free files carry a small watermark, and the website opens in full for the first ${FREE_PLAN.siteVisitors} people. Pay only when you want HD files, RSVP or unlimited visitors.`],
  ['What are Signature designs?', 'Signature card designs have a hand-drawn ornament layer. They cost the same as every other card design. Some website designs are marked Premium: you can try them free, and guests see them once the website is on Site Premium or Complete.'],
  ['Can I change the design after paying?', 'Yes. Switch designs, edit words and remake files as often as you like.'],
  ['I live abroad. Can I pay?', 'Yes, international cards work. Your guests in India get the same WhatsApp-friendly files.'],
];

/** Website plans side by side. */
const SITE_ROWS: Array<[string, boolean | string, boolean | string, boolean | string]> = [
  ['Write the whole page with AI', true, true, true],
  ['Cover, welcome, schedule, venue map, family', true, true, true],
  ['RSVP: guests reply in one tap, you see the count', false, true, true],
  ['Opening scene', 'Envelope', 'All 5', 'All 5'],
  ['Animated characters', 'Couple, Ganesha, diya, kalash', 'Full cast', 'Full cast'],
  ['Story, couple, gallery, video, dress code, FAQ', false, true, true],
  ['Guest wishes & Shagun (UPI) section', false, true, true],
  ['Personal links for guests', 'Up to 25', 'Unlimited', 'Unlimited'],
  ['Your own short link name', false, true, true],
  ['Background music', false, true, true],
  ['Noyta credit', 'Bar on screen', 'One line at the end', 'None'],
  ['People who can open the full page', `${FREE_PLAN.siteVisitors}`, 'Unlimited', 'Unlimited'],
  ['Gift wishlist, family tree, live wedding-day bar, guest photo wall', false, true, true],
  ['Live updates on the day + live stream', false, true, true],
  ['Travel & stay: each guest sees their room and pickup', false, false, true],
  ['Second language (one tap to switch)', false, false, true],
  ['Sections only for chosen guest groups', false, false, true],
  ['Password / guests-only access', false, false, true],
  ['Online after the event', '15 days', '1 year', '2 years'],
];

/** Crossed-out price only while a real sale runs (`wasPaise`), never a standing MRP. */
function Price({ p, size = 'lg', light }: { p: PricedProduct; size?: 'lg' | 'sm'; light?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={clsx('font-display leading-none', size === 'lg' ? 'text-[2.75rem]' : 'text-2xl')}>{formatINR(p.pricePaise)}</span>
      {p.wasPaise && <s className={clsx('text-sm', light ? 'text-white/60' : 'text-ink-soft')}>{formatINR(p.wasPaise)}</s>}
      {p.sale && <span className="badge">{p.sale.percentOff}% off</span>}
    </span>
  );
}

export default async function PricingPage({ params }: LocaleParams) {
  await enterLocale(params, EN_ONLY);
  const { products: PRODUCTS, sale } = await loadOffers();
  const singles = SINGLES.filter((c) => !PRODUCTS[c].disabled).map((c) => PRODUCTS[c]);
  const complete = PRODUCTS[COMPLETE].disabled ? null : PRODUCTS[COMPLETE];
  const bundles = customPlans(PRODUCTS, 'plan');
  const later = [...LATER.filter((c) => !PRODUCTS[c].disabled).map((c) => PRODUCTS[c]), ...customPlans(PRODUCTS, 'addon')];
  const singlesTotal = singles.reduce((n, p) => n + p.pricePaise, 0);
  return (
    <>
      <JsonLd data={pricingSchema(PRODUCTS, sale)} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 py-16 lg:px-12 lg:py-24">
        <span className="kicker mb-8">Pricing</span>
        <h1 className="display-md max-w-4xl">
          Free to make.
          <br />
          <span className="text-ink-soft">Pay once, only for what you need.</span>
        </h1>
        <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Make your card, video and website and share them free, with a small watermark. Pay once per event for HD files, RSVP or the full website. No subscription. UPI, cards and wallets accepted.
        </p>
        {sale && (
          <p className="badge mt-4">
            {sale.name}: {sale.percentOff}% off{sale.productCodes.length ? ' selected plans' : ' everything'} until {new Date(sale.endsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </p>
        )}

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {/* 1. Free */}
          <section className="flex flex-col rounded-[var(--radius-card)] border border-hairline bg-surface p-7">
            <h2 className="text-2xl">Free</h2>
            <p className="mt-1 text-sm text-ink-soft">Make and share, with a small watermark.</p>
            <p className="font-display mt-5 text-[2.75rem] leading-none">₹0</p>
            <ul className="mb-8 mt-6 flex flex-col gap-3 text-[0.95rem]">
              {FREE.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className="mt-1 size-4 shrink-0 text-leaf" strokeWidth={2.5} aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <ButtonLink href="/create" variant="line" className="mt-auto w-full">
              Start free
            </ButtonLink>
          </section>

          {/* 2. Pick one */}
          <section className="flex flex-col rounded-[var(--radius-card)] border border-hairline bg-surface p-7">
            <h2 className="text-2xl">Pick one</h2>
            <p className="mt-1 text-sm text-ink-soft">Only the card, the video or the website. One time, per event.</p>
            <ul className="mb-8 mt-5 flex flex-col divide-y divide-hairline">
              {singles.map((p) => (
                <li key={p.code} className="flex items-center justify-between gap-4 py-4 first:pt-0">
                  <span className="min-w-0">
                    <strong className="block font-medium">{p.name}</strong>
                    <span className="block text-sm text-ink-soft">{SINGLE_LINE[p.code as ProductCode] ?? p.description}</span>
                  </span>
                  <Price p={p} size="sm" />
                </li>
              ))}
            </ul>
            <ButtonLink href="/create" variant="line" className="mt-auto w-full">
              Make an invitation
            </ButtonLink>
          </section>

          {/* 3. Complete */}
          {complete && (
            <section className="flex flex-col rounded-[var(--radius-card)] border border-plum bg-plum p-7 text-white dark:border-gold/40 dark:bg-plum-deep">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-2xl">{complete.name}</h2>
                <span className="whitespace-nowrap bg-ink px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-widest text-ivory">Best value</span>
              </div>
              <p className="mt-1 text-sm text-white/70">Everything for one event. One time.</p>
              <p className="mt-5">
                <Price p={complete} light />
              </p>
              <ul className="mb-8 mt-6 flex flex-col gap-3 text-[0.95rem] text-white/90">
                {['HD card and PDF', 'HD video invite', 'Site Premium website with RSVP and guest links', 'Print-ready PDF', '1 AI intro clip'].map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-1 size-4 shrink-0" strokeWidth={2.5} aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              {singlesTotal > complete.pricePaise && (
                <p className="-mt-4 mb-6 text-sm text-white/70">Costs less than buying the card, video and website separately ({formatINR(singlesTotal)}).</p>
              )}
              <ButtonLink href="/create" variant="solid" className="mt-auto w-full !bg-white !text-black hover:!bg-white/90">
                Get Complete
              </ButtonLink>
            </section>
          )}
        </div>

        {/* Admin-made campaign bundles, if any are on sale. */}
        {bundles.length > 0 && (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {bundles.map((p) => (
              <li key={p.code} className="flex flex-col rounded-[var(--radius-card)] border border-hairline bg-surface p-6">
                <h2 className="text-xl">{p.name}</h2>
                <p className="mt-3">
                  <Price p={p} />
                </p>
                <p className="mt-3 text-[0.95rem] text-ink-soft">{p.description}</p>
                <ButtonLink href="/create" variant="line" className="mt-6 w-full sm:w-auto sm:self-start">
                  Make an invitation
                </ButtonLink>
              </li>
            ))}
          </ul>
        )}

        <section className="mt-16 flex flex-col gap-4">
          <details className="group rounded-[var(--radius-card)] border border-hairline bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
              <span>
                <span className="block text-xl">Compare website plans</span>
                <span className="block text-sm text-ink-soft">Try every section, opening and character free in the builder. Guests see the parts your plan includes.</span>
              </span>
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="overflow-x-auto border-t border-hairline">
              <table className="w-full min-w-[640px] text-left text-[0.95rem]">
                <thead className="bg-surface-2 text-sm">
                  <tr className="border-b border-hairline">
                    <th className="sticky left-0 bg-surface-2 p-4 font-medium">Feature</th>
                    <th className="p-4 font-medium">
                      Free
                      <span className="block font-normal text-ink-soft">₹0</span>
                    </th>
                    <th className="bg-tint p-4 font-medium">
                      {PRODUCTS.website.name}
                      <span className="block font-normal text-ink-soft">{formatINR(PRODUCTS.website.pricePaise)} · also in {PRODUCTS[COMPLETE].name}</span>
                    </th>
                    <th className="p-4 font-medium">
                      {PRODUCTS.website_royale.name}
                      <span className="block font-normal text-ink-soft">{formatINR(PRODUCTS.website_royale.pricePaise)}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {SITE_ROWS.map(([label, ...cells]) => (
                    <tr key={label}>
                      <th scope="row" className="sticky left-0 bg-surface p-4 font-normal">
                        {label}
                      </th>
                      {cells.map((c, i) => (
                        <td key={i} className={clsx('p-4', i === 1 && 'bg-tint/50')}>
                          {c === true ? (
                            <Check className="size-5 text-leaf" strokeWidth={2.5} aria-label="Included" />
                          ) : c === false ? (
                            <Minus className="size-5 text-ink-soft/40" aria-label="Not included" />
                          ) : (
                            <span className="text-ink-soft">{c}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <details className="group rounded-[var(--radius-card)] border border-hairline bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
              <span>
                <span className="block text-xl">Extras you can add later</span>
                <span className="block text-sm text-ink-soft">Offered inside your invitation when you need them. Nothing to decide now.</span>
              </span>
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="flex flex-col border-t border-hairline px-5 sm:px-6">
              {later.map((a) => (
                <li key={a.code} className="flex justify-between gap-4 border-b border-line py-4 last:border-0">
                  <span>
                    <strong className="font-medium">{a.name}</strong>
                    <span className="block text-sm text-ink-soft">{a.description}</span>
                  </span>
                  <Price p={a} size="sm" />
                </li>
              ))}
            </ul>
          </details>
        </section>

        <section className="mt-16 max-w-3xl">
          <h2 className="text-2xl">Questions</h2>
          <dl className="mt-4 flex flex-col gap-5">
            {PRICING_FAQ.map(([q, a]) => (
              <div key={q}>
                <dt className="font-medium">{q}</dt>
                <dd className="mt-1 text-ink-soft">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/**
 * Plans as schema.org Offers on the Noyta WebApplication, published by the Organization the
 * landing page declares (`/#org`), plus the FAQ. Prices are the live ones the page shows; a sale price carries its end date.
 */
function pricingSchema(products: ActiveOffersDto['products'], sale: ActiveOffersDto['sale']) {
  const url = `${BRAND.url}/pricing`;
  const validUntil = sale ? new Date(sale.endsAt).toISOString().slice(0, 10) : undefined;
  const offer = (code: string, category: string) => {
    const p = products[code]!;
    return {
      '@type': 'Offer',
      name: p.name,
      description: p.description,
      category,
      price: (p.pricePaise / 100).toFixed(2),
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url,
      ...(p.sale && validUntil ? { priceValidUntil: validUntil } : {}),
    };
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${BRAND.url}/#app`,
        name: BRAND.name,
        url: BRAND.url,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (web browser)',
        publisher: { '@id': `${BRAND.url}/#org` },
        offers: [
          {
            '@type': 'Offer',
            name: 'Free',
            description: FREE.join('. '),
            category: 'Plan',
            price: '0',
            priceCurrency: 'INR',
            url,
          },
          ...[...SINGLES, COMPLETE].filter((c) => !products[c].disabled).map((c) => offer(c, 'Plan, one time per event')),
          ...customPlans(products, 'plan').map((p) => offer(p.code, 'Plan, one time per event')),
          ...LATER.filter((c) => !products[c].disabled).map((c) => offer(c, 'Add-on')),
          ...customPlans(products, 'addon').map((p) => offer(p.code, 'Add-on')),
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: PRICING_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };
}
