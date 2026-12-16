import { BRAND, formatINR, getEventType, type PricedProduct } from '@cardai/shared';
import { ArrowRight, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { AltLanguageLink } from '@/components/seo/alt-language-link';
import { JsonLd } from '@/components/seo/json-ld';
import { CardShot } from '@/components/studio/primitives';
import { ButtonLink } from '@/components/ui/button';
import { postHref, postsForOccasion } from '@/features/blog';
import { OCCASION_PAGES, occasionBySlug, type L, type OccasionPage } from '@/features/occasions/content';
import { designsFor } from '@/features/occasions/designs';
import { OCCASION_GUIDES } from '@/features/occasions/guides';
import { HINGLISH_FAQ } from '@/features/occasions/hinglish';
import { occasionHref } from '@/features/occasions/routes';
import { localePath, siteAlternates } from '@/i18n/site';
import { enterLocale } from '@/i18n/site-server';
import { loadOffers } from '@/lib/offers-server';

/** One landing page per occasion at /<occasion>-invitation; any other top-level path 404s. */
export const dynamicParams = false;

export function generateStaticParams() {
  return OCCASION_PAGES.map((o) => ({ occasion: o.slug }));
}

type Props = { params: Promise<{ locale: string; occasion: string }> };

/**
 * What this page offers, as words for headings, buttons and alt text. Festival pages (slug ends in
 * "card") are about a greeting to forward, so calling it an "invitation" would contradict their H1.
 */
function wordsFor(o: OccasionPage) {
  const greeting = o.slug.endsWith('card');
  // Festivals are proper nouns (Diwali, Eid); "Holiday greetings" already says greeting.
  const name = greeting ? o.name.en.replace(/ greetings?$/i, '') : o.name.en;
  const noun = greeting ? 'greeting card' : 'invitation';
  const one = `${greeting ? name : name.toLowerCase()} ${noun}`;
  const nameHi = greeting ? o.name.hi.replace(/ की शुभकामना$/, '').replace('नया साल', 'नव वर्ष') : o.name.hi;
  return {
    greeting,
    /** "Lohri greeting card" / "Haldi invitation", for headings. */
    title: `${name} ${noun}`,
    /** Mid-sentence: "haldi invitation". */
    one,
    /** With its article: "an engagement invitation". */
    a: `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}`,
    hi: `${nameHi} ${greeting ? 'शुभकामना कार्ड' : 'निमंत्रण'}`,
    /** "लोहड़ी का शुभकामना कार्ड" */
    hiOf: `${nameHi} का ${greeting ? 'शुभकामना कार्ड' : 'निमंत्रण'}`,
  };
}

/**
 * Endings for a short Hindi intro, longest first: many intros are one line (80–120 chars), which
 * wastes the snippet, so the first ending that keeps the whole thing within 160 chars is added.
 */
const HINDI_DESC_ENDINGS = [' हिन्दी समेत 12 भाषाओं में, फ्री में बनाएँ और WhatsApp पर भेजें।', ' फ्री में बनाएँ और WhatsApp पर भेजें।'];

/** Hindi <title> and description, built from the page's own Hindi copy. */
function hindiMeta(o: OccasionPage): { title: string; description: string } {
  const w = wordsFor(o);
  const title = `${w.hi}${w.greeting ? '' : ' कार्ड'} और वीडियो बनाएँ`;
  const intro = o.intro.hi;
  if (intro.length > 158) return { title, description: `${intro.slice(0, intro.lastIndexOf(' ', 155))}…` };
  const ending = intro.length < 130 ? HINDI_DESC_ENDINGS.find((e) => intro.length + e.length <= 160) : undefined;
  return { title, description: ending ? intro + ending : intro };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, occasion } = await params;
  const o = occasionBySlug(occasion);
  if (!o) return {};
  const hi = locale === 'hi';
  const path = `/${o.slug}`;
  const { title, description } = hi ? hindiMeta(o) : { title: o.title, description: o.description };
  const full = `${title} · ${BRAND.name}`;
  return {
    title,
    description,
    alternates: siteAlternates(path, locale),
    // Nested openGraph replaces the layout's, so siteName/locale repeat. og:image comes from ./opengraph-image.tsx.
    openGraph: { siteName: BRAND.name, type: 'website', locale: hi ? 'hi_IN' : 'en_IN', alternateLocale: [hi ? 'en_IN' : 'hi_IN'], url: localePath(path, locale), title: full, description },
    twitter: { card: 'summary_large_image', title: full, description },
  };
}

export default async function OccasionLandingPage({ params }: Props) {
  const hi = (await enterLocale(params)) === 'hi';
  const o = occasionBySlug((await params).occasion);
  if (!o) notFound();
  const t = (x: L) => (hi ? x.hi : x.en);
  const words = wordsFor(o);
  const ev = getEventType(o.type);
  const [designs, { products }] = await Promise.all([designsFor(o.type), loadOffers()]);
  const hinglish = hi ? undefined : HINGLISH_FAQ[o.type];
  const faq = [...o.faq.map((f): [string, string] => [t(f.q), t(f.a)]), ...(hinglish ? [hinglish] : []), ...sharedFaq(o, hi, [products.card, products.video, products.website, products.combo])];
  const createHref = `/create?type=${o.type}`;
  const galleryHref = `/templates?type=${o.type}`;
  const functions = ev.defaultFunctions;
  const guides = postsForOccasion(o.type).slice(0, 3);
  const guide = OCCASION_GUIDES[o.type];

  return (
    <>
      <JsonLd data={structuredData(o, hi, faq, designs.slice(0, 8), guides.length ? guides.map((g) => g.h1) : [])} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1400px] px-6 pb-20 pt-10 lg:px-12 lg:pt-16">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <nav aria-label={hi ? 'ब्रेडक्रम्ब' : 'Breadcrumb'} className="font-mono text-xs text-ink-soft">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href={hi ? '/hi' : '/'} className="tap-pad hover:text-ink">{hi ? 'होम' : 'Home'}</Link>
              </li>
              <li aria-hidden>/</li>
              <li>
                <Link href="/templates" className="tap-pad hover:text-ink">{hi ? 'निमंत्रण डिज़ाइन' : 'Invitation designs'}</Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-ink">{hi ? words.hi : `${words.title}s`}</li>
            </ol>
          </nav>
          <AltLanguageLink path={`/${o.slug}`} locale={hi ? 'hi' : 'en'} />
        </div>

        {/* ---------------- Hero: keyword H1, intro, the two ways in, three real designs ---------------- */}
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="kicker mb-8">{hi ? words.hi : `${words.title}s`}</span>
            <h1 className="display-md max-w-3xl">{t(o.h1)}</h1>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ink-soft">{t(o.intro)}</p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={createHref} size="lg">
                {hi ? `${words.hiOf} बनाएँ` : `Make ${words.a}`}
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href={galleryHref} size="lg" variant="line">
                {hi ? 'सारे डिज़ाइन देखें' : 'See all designs'}
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-ink-soft">{hi ? 'बनाना और भेजना मुफ़्त। कोई सब्सक्रिप्शन नहीं।' : 'Free to make and share. No subscription.'}</p>
          </div>
          {designs.length >= 3 && (
            <div className="relative hidden h-[460px] lg:col-span-5 lg:block">
              {designs.slice(0, 3).map((d, k) => (
                <CardShot
                  key={d.id}
                  id={d.id}
                  alt={`${d.family?.name ?? d.name} ${words.one} design`}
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

        {/* ---------------- What you get ---------------- */}
        <section className="mt-20 lg:mt-28">
          <h2 className="sr-only">{hi ? 'आपको क्या मिलता है' : 'What you get'}</h2>
          <div className="grid divide-y divide-hairline border-y border-hairline md:grid-cols-3 md:divide-x md:divide-y-0">
            {[
              hi
                ? [words.greeting ? 'शुभकामना कार्ड' : 'निमंत्रण कार्ड', 'HD इमेज कार्ड WhatsApp के लिए, और छपाई के लिए 5×7 इंच PDF।']
                : [words.greeting ? 'Greeting card' : 'Invitation card', 'An HD image card for WhatsApp, and a print-ready 5×7 inch PDF.'],
              hi
                ? [words.greeting ? 'शुभकामना वीडियो' : 'वीडियो निमंत्रण', '9:16 वीडियो, 16 MB से कम, ताकि WhatsApp पर धुंधला न हो।']
                : [words.greeting ? 'Video greeting' : 'Video invite', 'A 9:16 video kept under 16 MB, so WhatsApp forwards it without blurring.'],
              hi
                ? [words.greeting ? 'पार्टी की वेबसाइट' : 'निमंत्रण वेबसाइट', 'छोटा लिंक, नक्शे पर जगह, और हर कार्यक्रम के लिए RSVP।']
                : [words.greeting ? 'Party website' : 'Invitation website', 'A short link with the venue on a map and RSVP for every function.'],
            ].map(([h, d]) => (
              <div key={h} className="py-8 md:px-8 md:first:pl-0">
                <h3 className="font-display text-2xl">{h}</h3>
                <p className="mt-2 text-ink-soft">{d}</p>
              </div>
            ))}
          </div>
          {functions.length > 1 && (
            <div className="mt-10">
              <p className="font-mono text-xs text-ink-soft">{hi ? 'एक निमंत्रण में सारे कार्यक्रम' : 'Every function on one invite'}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {functions.map((f) => (
                  <li key={f} className="rounded-full border border-hairline px-4 py-1.5 text-sm">{f}</li>
                ))}
                <li className="rounded-full border border-dashed border-hairline px-4 py-1.5 text-sm text-ink-soft">{hi ? '+ अपना जोड़ें' : '+ add your own'}</li>
              </ul>
            </div>
          )}
        </section>

        {/* ---------------- Designs ---------------- */}
        {designs.length > 0 && (
          <section className="mt-20 lg:mt-28" aria-labelledby="designs-h">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 id="designs-h" className="display-md max-w-3xl">
                {hi ? `${words.hi} डिज़ाइन` : `${words.title} designs`}
              </h2>
              <Link href={galleryHref} className="tap-pad group inline-flex items-center gap-2 font-mono text-sm text-ink-soft hover:text-ink">
                {hi ? `सारे ${words.hi} डिज़ाइन` : `All ${words.one} designs`}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
            <ul className="template-grid mt-10">
              {designs.map((d) => {
                const family = d.family?.name ?? d.name;
                return (
                  <li key={d.id} className="template-tile min-w-0">
                    <Link href={`${createHref}&template=${d.id}`} className="group block">
                      <div className="template-card">
                        <CardShot
                          id={d.id}
                          alt={`${family} ${words.one} design`}
                          sizes="(max-width: 640px) 45vw, 200px"
                          className="w-full"
                        />
                      </div>
                      <span className="mt-2.5 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">{family}</span>
                        {d.premium && <span className="font-mono text-[0.6875rem] uppercase tracking-widest text-ink-soft">Premium</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* ---------------- Occasion guide: what it is, wording samples, tips (unique copy per page) ---------------- */}
        {guide && (
          <section className="mt-20 grid gap-12 lg:mt-28 lg:grid-cols-12" aria-labelledby="about-h">
            <div className="lg:col-span-5">
              <h2 id="about-h" className="display-md">{t(guide.aboutTitle)}</h2>
              <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink-soft">
                {guide.about.map((p) => (
                  <p key={p.en}>{t(p)}</p>
                ))}
              </div>
            </div>
            <div className="space-y-10 lg:col-span-7">
              <div>
                <h3 className="font-mono text-xs text-ink-soft">{hi ? `${words.hi} के शब्द` : `${words.title} wording`}</h3>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {guide.wording.map((w) => (
                    <figure key={w.label.en} className="rounded-[var(--radius-card)] border border-hairline p-6">
                      <figcaption className="text-sm font-medium">{t(w.label)}</figcaption>
                      <p lang={hi ? 'hi' : 'en'} className="mt-3 whitespace-pre-line text-ink-soft">{t(w.text)}</p>
                    </figure>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-mono text-xs text-ink-soft">{hi ? 'सुझाव' : 'Tips'}</h3>
                <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-soft">
                  {guide.tips.map((tip) => (
                    <li key={tip.en}>{t(tip)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* ---------------- How it works (ordered steps, featured-snippet friendly) ---------------- */}
        <section className="mt-20 lg:mt-28" aria-labelledby="how-h">
          <h2 id="how-h" className="display-md max-w-3xl">
            {hi ? `${words.hiOf} कैसे बनाएँ` : `How to make ${words.a}`}
          </h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {(hi
              ? [
                  ['डिज़ाइन चुनें', 'कोई भी डिज़ाइन अपने नामों के साथ मुफ़्त में देखें।'],
                  ['जानकारी भरें', words.greeting ? 'परिवार का नाम और अपना संदेश लिखिए, या ऊपर के शब्दों में से चुनिए। AI 12 भाषाओं में लिखता है।' : 'नाम, तारीख़, जगह और कार्यक्रम लिखिए या बोलिए। AI 12 भाषाओं में शब्द लिखता है।'],
                  ['भेजें', 'कार्ड और वीडियो डाउनलोड करें, वेबसाइट का लिंक WhatsApp पर भेजें।'],
                ]
              : [
                  ['Pick a design', 'Preview any design with your own names, free.'],
                  ['Add the details', words.greeting ? 'Sign it with your family name and write your wish, or copy one from above. AI writes in 12 languages.' : 'Type or speak the names, date, venue and functions. AI writes the wording in 12 languages.'],
                  ['Share it', 'Download the card and video, and send the website link on WhatsApp.'],
                ]
            ).map(([h, d], k) => (
              <li key={h} className="border-t border-ink pt-6">
                <span className="font-mono text-xs text-ink-soft">{String(k + 1).padStart(2, '0')}</span>
                <h3 className="mt-3 font-display text-2xl">{h}</h3>
                <p className="mt-2 text-ink-soft">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------- FAQ (no JS; same list is sent as FAQPage schema) ---------------- */}
        <section id="faq" className="mt-20 grid gap-12 lg:mt-28 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="kicker mb-8">FAQ</span>
            <h2 className="display-md">{hi ? `${words.hi}: सवाल` : `${words.title} questions`}</h2>
            {!hi && (
              <p className="mt-6 text-ink-soft">
                Languages, payments, RSVP and sharing are covered in the{' '}
                <Link href="/faq" className="underline decoration-ink/20 underline-offset-4 hover:decoration-ink">full FAQ</Link>.
              </p>
            )}
          </div>
          <div className="divide-y divide-ink/10 border-y border-ink/10 lg:col-span-7">
            {faq.map(([q, a], k) => (
              <details key={q} className="faq group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-5 text-base sm:gap-6 sm:py-6 sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span className="font-mono text-xs text-ink-soft">{String(k + 1).padStart(2, '0')}</span>
                  <span className="flex-1">{q}</span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-ink/15 text-ink-soft transition-transform duration-300 ease-[var(--ease-out-quint)] group-open:rotate-45">
                    <Plus className="size-4" aria-hidden />
                  </span>
                </summary>
                <p className="max-w-2xl pb-6 pl-9 text-ink-soft sm:pl-11">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------------- Guides for this occasion (blog, English) ---------------- */}
        {guides.length > 0 && (
          <section className="mt-20 lg:mt-28" aria-labelledby="guides-h">
            <h2 id="guides-h" className="display-md max-w-3xl">
              {hi ? `${words.hi}: शब्द और गाइड` : `${words.title} wording and guides`}
            </h2>
            <ul className="mt-10 grid gap-8 md:grid-cols-3">
              {guides.map((g) => (
                <li key={g.slug} className="border-t border-ink pt-6">
                  <p className="font-mono text-xs text-ink-soft">{g.category}</p>
                  <Link href={postHref(g)} className="mt-3 block font-display text-xl leading-snug hover:underline hover:decoration-ink/30 hover:underline-offset-4">
                    {g.h1}
                  </Link>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{g.excerpt}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------------- Related occasions + closing CTA ---------------- */}
        <section className="mt-20 border-t border-hairline pt-12 lg:mt-28" aria-labelledby="more-h">
          <h2 id="more-h" className="font-mono text-xs text-ink-soft">{hi ? 'दूसरे अवसर' : 'Other occasions'}</h2>
          <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-lg">
            {o.related.map((r) => {
              const other = OCCASION_PAGES.find((p) => p.type === r)!;
              return (
                <li key={r}>
                  <Link href={localePath(occasionHref(r), hi ? 'hi' : 'en')} className="tap-pad underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
                    {hi ? wordsFor(other).hi : `${wordsFor(other).title}s`}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-16 flex flex-col items-start gap-6 rounded-[var(--radius-card)] border border-hairline p-8 sm:flex-row sm:items-center sm:justify-between lg:p-12">
            <p className="font-display text-3xl lg:text-4xl">{hi ? 'दो मिनट में तैयार।' : 'Ready in two minutes.'}</p>
            <ButtonLink href={createHref} size="lg">
              {hi ? 'शुरू करें' : 'Start free'}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/**
 * The two questions every occasion shares; prices are live, so a sale shows up here too. Keep it at
 * two: anything that reads the same on every page (languages, WhatsApp) belongs on /faq, linked below.
 */
function sharedFaq(o: OccasionPage, hi: boolean, [card, video, website, combo]: PricedProduct[]): Array<[string, string]> {
  const w = wordsFor(o);
  const p = (x: PricedProduct | undefined) => (x ? formatINR(x.pricePaise) : '');
  return hi
    ? [
        [
          `${w.hiOf} बनाने में कितना ख़र्च है?`,
          `बनाना और भेजना मुफ़्त है। ज़्यादा चाहिए तो एक बार भुगतान: ${card?.name} ${p(card)}, ${video?.name} ${p(video)}, ${website?.name} ${p(website)}, या तीनों ${combo?.name} में ${p(combo)}। कोई सब्सक्रिप्शन नहीं।`,
        ],
        [
          `क्या ${w.greeting ? w.hi : `${o.name.hi} का कार्ड`} ऑनलाइन नाम के साथ फ्री में एडिट कर सकते हैं?`,
          'हाँ। अपने नाम, तारीख़ और जगह लिखिए और हर डिज़ाइन फ्री में अपने नामों के साथ देखिए। शब्द, रंग और फ़ोटो एडिटर में कभी भी बदल सकते हैं; कोई ऐप नहीं चाहिए।',
        ],
      ]
    : [
        [
          `How much does ${w.a} cost?`,
          `Making and sharing is free. Pay once if you want more: ${card?.name} ${p(card)}, ${video?.name} ${p(video)}, ${website?.name} ${p(website)}, or all three in the ${combo?.name} for ${p(combo)}. No subscription.`,
        ],
        // Matches the common search phrasing "<occasion> invitation card online editing free / with name editing".
        [
          `Can I edit ${w.a}${w.greeting ? '' : ' card'} online with names, free?`,
          'Yes. Type your names, date and venue and preview every design with them, free. Change the wording, colours and photos in the editor any time, in the browser, with no app.',
        ],
      ];
}

function structuredData(o: OccasionPage, hi: boolean, faq: Array<[string, string]>, designs: Array<{ id: string; name: string; family?: { name: string } | undefined }>, guideTitles: string[]) {
  const w = wordsFor(o);
  const url = `${BRAND.url}${localePath(`/${o.slug}`, hi ? 'hi' : 'en')}`;
  const ogImage = `${BRAND.url}/${o.slug}/opengraph-image`;
  const shot = (id: string) => `${BRAND.url}/showcase/${id}.jpg`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: o.title,
        description: o.description,
        inLanguage: hi ? 'hi-IN' : 'en-IN',
        isPartOf: { '@id': `${BRAND.url}/#site` },
        about: { '@id': `${url}#app` },
        primaryImageOfPage: { '@type': 'ImageObject', url: ogImage, width: 1200, height: 630 },
        image: [ogImage, ...designs.slice(0, 3).map((d) => shot(d.id))],
        ...(guideTitles.length ? { mentions: guideTitles.map((name) => ({ '@type': 'Article', name })) } : {}),
      },
      {
        '@type': 'WebApplication',
        '@id': `${url}#app`,
        name: `${BRAND.name} ${w.title} maker`,
        url,
        description: o.description,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (web browser)',
        inLanguage: hi ? 'hi-IN' : 'en-IN',
        publisher: { '@id': `${BRAND.url}/#org` },
        image: ogImage,
        offers: { '@type': 'Offer', priceCurrency: 'INR', price: 0, description: 'Free to make and share; pay once per event for HD, video, website and print upgrades.' },
      },
      {
        '@type': 'ItemList',
        name: `${w.title} designs`,
        itemListElement: designs.map((d, k) => ({
          '@type': 'ListItem',
          position: k + 1,
          item: { '@type': 'ImageObject', name: `${d.family?.name ?? d.name} ${w.one} design`, contentUrl: shot(d.id), url: `${BRAND.url}/create?type=${o.type}&template=${d.id}` },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BRAND.url },
          { '@type': 'ListItem', position: 2, name: 'Invitation designs', item: `${BRAND.url}/templates` },
          { '@type': 'ListItem', position: 3, name: `${w.title}s`, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        url,
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };
}
