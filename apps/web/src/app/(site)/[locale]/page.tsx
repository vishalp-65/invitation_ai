import { getTranslations } from 'next-intl/server';
import { localePath, siteAlternates } from '@/i18n/site';
import { enterLocale, type LocaleParams } from '@/i18n/site-server';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { MobileDock } from '@/components/marketing/mobile-dock';
import { StudioCta } from '@/components/studio/cta';
import { StudioVideoCarousel } from '@/components/studio/design-showcase';
import { StudioFeatures } from '@/components/studio/features';
import { StudioHero } from '@/components/studio/hero';
import { StudioLanguages } from '@/components/studio/languages';
import { StudioLiveRsvp } from '@/components/studio/live-rsvp';
import { StudioDesignGallery } from '@/components/studio/design-gallery';
import { StudioOccasions } from '@/components/studio/occasions';
import { StudioPricing } from '@/components/studio/pricing';
import { StudioProcess } from '@/components/studio/process';
import { StudioSiteDeck } from '@/components/studio/site-deck';
import { StudioVoices } from '@/components/studio/voices';
import { StudioWhy } from '@/components/studio/why';
import { ArtProvider, Frame, Kicker } from '@/components/studio/primitives';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { BRAND, formatINR } from '@cardai/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/seo/json-ld';
import { FaqList } from '@/components/seo/faq-list';
import { DEFAULT_OG_IMAGE } from '@/components/seo/og';
import { homeFaq } from '@/features/faq/content';
import { loadOffers } from '@/lib/offers-server';
import { WHATSAPP_CHAT_URL } from '@/lib/whatsapp';

const WHATSAPP_BOT = WHATSAPP_CHAT_URL;

// Broadest intent first ("invitation card maker"), then the two biggest occasions ("shaadi" keeps it
// within 60 chars and matches how people search; "wedding" is in the description); the brand
// ends the title so "Noyta" searches match it too.
const TITLE = `Free Invitation Card & Video Maker: Shaadi, Birthday · ${BRAND.name}`;
const DESCRIPTION =
  'Make invitation cards, WhatsApp video invites and RSVP websites free: wedding (shaadi), birthday, griha pravesh, puja and more, in 12 Indian languages.';

// Hindi searches mix scripts ("शादी कार्ड", "invitation card"), so the Hindi title carries both.
const TITLE_HI = `शादी कार्ड और वीडियो निमंत्रण फ्री में बनाएँ · ${BRAND.name}`;
const DESCRIPTION_HI =
  'शादी, जन्मदिन, गृह प्रवेश और पूजा के लिए निमंत्रण कार्ड, WhatsApp वीडियो और RSVP वेबसाइट फ्री में बनाएँ — हिन्दी और 11 भारतीय भाषाओं में, दो मिनट में।';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const hi = (await params).locale === 'hi';
  const title = hi ? TITLE_HI : TITLE;
  const description = hi ? DESCRIPTION_HI : DESCRIPTION;
  const url = localePath('/', hi ? 'hi' : 'en');
  return {
    // Main search term first; the brand tagline stays the default title for other pages.
    title: { absolute: title },
    description,
    alternates: siteAlternates('/', hi ? 'hi' : 'en'),
    // Repeats the layout's siteName / locale: Next replaces nested openGraph objects instead of merging them.
    openGraph: { siteName: BRAND.name, type: 'website', locale: hi ? 'hi_IN' : 'en_IN', alternateLocale: [hi ? 'en_IN' : 'hi_IN'], url, title, description, images: [DEFAULT_OG_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Landing page, "studio" theme: full-screen video hero, then numbered sections with huge serif
 * headlines, mono labels and hairline panels. Section order follows the studio template.
 */
export default async function HomePage({ params }: LocaleParams) {
  const hi = (await enterLocale(params)) === 'hi';
  const t = await getTranslations();
  const { products, designs } = await loadOffers();
  const plans = [products.card, products.video, products.combo, products.website];
  const art = await landingArt();
  const prices = plans.map((p) => p.pricePaise / 100);
  const fromPrice = formatINR(Math.min(...plans.map((p) => p.pricePaise)));
  const faq = homeFaq(products);

  return (
    <ArtProvider names={art}>
      <JsonLd data={structuredData(Math.max(...prices), plans.length + 1, faq)} />
      <div className="grain bg-ivory">
        <SiteHeader overlay />
        <StudioHero hi={hi} cta={t('hero.cta')} whatsappHref={WHATSAPP_BOT} fromPrice={fromPrice} />

        {/* Order follows a first-time visitor's questions: how does it work, what do I get, what does
            it look like, what do guests see, does it speak my language, why not print, what does it cost. */}
        <main id="main">
          <StudioProcess hi={hi} cta={t('hero.cta')} />
          {/* Real, consented quotes only (features/testimonials/data.ts); hidden while that list is empty. */}
          <StudioVoices hi={hi} />
          <StudioFeatures hi={hi} />
          <StudioDesignGallery hi={hi} hidden={designs.hiddenTemplates} />
          <div className="cv-auto">
            <StudioVideoCarousel hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioSiteDeck hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioLiveRsvp hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioLanguages hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioWhy hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioOccasions hi={hi} />
          </div>
          <div className="cv-auto">
            <StudioPricing hi={hi} plans={plans} />
          </div>

          {/* ================= FAQ (no JS) ================= */}
          <section id="faq" className="cv-auto py-16 sm:py-24 lg:py-32">
            <Frame className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <Kicker className="mb-8">FAQ</Kicker>
                <h2 className="display-md">
                  <span className="sr-only">{hi ? 'निमंत्रण कार्ड से जुड़े सवाल और जवाब' : 'Invitation maker questions, answered'}</span>
                  <span aria-hidden>
                    {hi ? 'सवाल,' : 'Questions,'}
                    <br />
                    <span className="text-ink-soft">{hi ? 'जवाब।' : 'answered.'}</span>
                  </span>
                </h2>
              </div>
              <div className="lg:col-span-7">
                <FaqList items={faq} />
                <p className="mt-8 flex flex-wrap gap-x-8 gap-y-3 font-mono text-sm text-ink-soft">
                  <Link href="/faq" className="tap-pad underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink">
                    {hi ? 'सारे सवाल देखें' : 'All questions'}
                  </Link>
                  <Link href="/blog" className="tap-pad underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink">
                    {hi ? 'निमंत्रण के शब्द और गाइड' : 'Invitation wording & guides'}
                  </Link>
                </p>
              </div>
            </Frame>
          </section>

          <StudioCta hi={hi} cta={t('hero.cta')} whatsappHref={WHATSAPP_BOT} fromPrice={fromPrice} />
        </main>
        <MobileDock label={t('hero.cta')} whatsappHref={WHATSAPP_BOT} />
        <SiteFooter banner />
      </div>
    </ArtProvider>
  );
}

/** Names of the art images present in public/landing (empty slots then skip the request entirely). */
async function landingArt(): Promise<string[]> {
  try {
    const files = await readdir(path.join(process.cwd(), 'public', 'landing'));
    return files.filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4));
  } catch {
    return [];
  }
}

/** Organization, WebSite, the app itself (free plan plus the paid plans, up to `highPrice` INR) and the FAQ below. */
function structuredData(highPrice: number, offerCount: number, faq: Array<[string, string]>) {
  // Google's logo guidelines want a crawlable raster image of at least 112×112, so the 512px PNG, not the SVG favicon.
  const logo = { '@type': 'ImageObject', '@id': `${BRAND.url}/#logo`, url: `${BRAND.url}/icons/icon-512.png`, contentUrl: `${BRAND.url}/icons/icon-512.png`, width: 512, height: 512, caption: BRAND.name };
  const org = {
    '@type': 'Organization',
    '@id': `${BRAND.url}/#org`,
    name: BRAND.name,
    // Spellings people actually type for the brand (from न्योता), so they still find us.
    // Not "Nyota": other businesses trade under that name (a family event app, card printers).
    alternateName: [BRAND.domain, 'Noyta Invitations', 'न्योता', 'न्यौता'],
    url: BRAND.url,
    logo,
    image: { '@id': logo['@id'] },
    description: 'Online invitation maker for Indian families: invitation cards, WhatsApp video invites and RSVP websites in 12 Indian languages.',
    slogan: BRAND.tagline,
    // India first; Indian families abroad are the other real audience (/indian-wedding-e-invite-maker).
    areaServed: ['India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'United Arab Emirates'].map((name) => ({ '@type': 'Country', name })),
    knowsAbout: ['Invitation card making', 'Digital invitations', 'Wedding invitations', 'Shaadi card', 'Haldi, mehndi and sangeet invitations', 'Birthday invitations', 'Anniversary invitations', 'Video invitations', 'E-invites', 'E-cards', 'Wedding websites', 'RSVP'],
    email: BRAND.supportEmail,
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: BRAND.supportEmail, availableLanguage: ['English', 'Hindi'] },
    // Our profiles elsewhere, so search engines and AI assistants know they are the same Noyta.
    ...(BRAND.profiles.length ? { sameAs: [...BRAND.profiles] } : {}),
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      org,
      // WebSite name + alternateName feed the site name Google shows above the result.
      { '@type': 'WebSite', '@id': `${BRAND.url}/#site`, url: `${BRAND.url}/`, name: BRAND.name, alternateName: [`${BRAND.name} Invitations`, BRAND.domain], inLanguage: ['en-IN', 'hi-IN'], publisher: { '@id': org['@id'] } },
      {
        '@type': 'WebApplication',
        name: BRAND.name,
        url: BRAND.url,
        description: BRAND.tagline,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (web browser)',
        inLanguage: ['en-IN', 'hi-IN'],
        publisher: { '@id': org['@id'] },
        offers: { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: 0, highPrice, offerCount },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };
}
