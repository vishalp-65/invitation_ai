import { BRAND } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { getLocale } from 'next-intl/server';
import { OCCASION_PAGES } from '@/features/occasions/content';
import { localePath } from '@/i18n/site';
import { ArtImage } from '@/components/studio/primitives';
import { WHATSAPP_CHAT_URL } from '@/lib/whatsapp';
import { FooterGroup } from './footer-group';
import { Logo } from './logo';

/**
 * Site footer. A server component: plain links, so it adds no client JavaScript. On Hindi pages
 * the labels are Hindi and links go to the Hindi version wherever one exists. The full occasion
 * row gives every occasion page a link from every page (otherwise the smaller ones are orphans).
 */
export async function SiteFooter({ banner = false }: { banner?: boolean } = {}) {
  const hi = (await getLocale()) === 'hi';
  const L = (en: string, h: string) => (hi ? h : en);
  const lp = (path: string) => localePath(path, hi ? 'hi' : 'en');
  return (
    <footer className="relative bg-night text-white [color-scheme:dark]">
      {/* Panoramic art banner (home page). Drop /landing/footer-panorama.jpg in to replace the glow. */}
      {banner && (
        <div className="art-wrap-all relative h-[240px] w-full overflow-clip sm:h-[300px] md:h-[420px]">
          <ArtImage name="footer-panorama" collapse className="parallax-slow absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-night" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/40" />
        </div>
      )}
      <div
        className={clsx(
          'relative z-10 mx-auto max-w-[1400px] px-5 sm:px-6 lg:px-12',
          banner && 'pb-24 lg:pb-0',
        )}
      >
        <div className="grid gap-x-8 pt-12 pb-6 sm:grid-cols-3 sm:gap-y-10 sm:py-14 lg:grid-cols-7 lg:gap-8 lg:py-20">
          <div className="sm:col-span-3 lg:col-span-2">
            <Logo tone="light" />
            <p className="mb-8 mt-6 max-w-xs text-sm leading-relaxed text-white/50">
              {BRAND.name} (from न्योता, “nyota” — an invitation) makes invitation cards, video
              invites and invitation websites for every Indian family occasion, in your language.
            </p>
            {WHATSAPP_CHAT_URL && (
              <a
                href={WHATSAPP_CHAT_URL}
                target="_blank"
                rel="noopener"
                className="group flex w-fit items-center gap-1 text-sm text-white/60 transition-colors hover:text-white"
              >
                WhatsApp
                <ArrowUpRight className="size-3 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </a>
            )}
          </div>
          <FooterCol
            title={L('Make', 'बनाएँ')}
            links={[
              ['/create', L('Make an invitation', 'निमंत्रण बनाएँ')],
              [lp('/invitation-card-maker'), L('Invitation card maker', 'निमंत्रण कार्ड मेकर')],
              [lp('/video-invitation-maker'), L('Video invitation maker', 'वीडियो निमंत्रण मेकर')],
              ['/invitation-website-maker', L('Wedding website', 'शादी की वेबसाइट')],
              ['/free-invitation-maker', L('Free invitation maker', 'फ्री निमंत्रण मेकर')],
              [lp('/shadi-card-maker'), L('Shadi card maker', 'शादी कार्ड मेकर')],
              [lp('/nyota-card-maker'), L('Nyota card maker', 'न्योता कार्ड मेकर')],
              [lp('/e-invitation-card-maker'), L('Digital invitation maker', 'डिजिटल निमंत्रण मेकर')],
              ['/templates', L('Designs', 'डिज़ाइन')],
              ['/pricing', L('Pricing', 'कीमत')],
            ]}
          />
          <FooterCol
            title={L('Occasions', 'अवसर')}
            links={OCCASION_PAGES.slice(0, 6).map((o): [string, string] => [lp(`/${o.slug}`), hi ? `${o.name.hi} निमंत्रण` : `${o.name.en} invitations`])}
          />
          <FooterCol
            title={L('Languages', 'भाषाएँ')}
            links={[
              ['/invitation-maker/hindi', 'Hindi card maker'],
              ['/invitation-maker/marathi', 'Marathi card maker'],
              ['/invitation-maker/gujarati', 'Gujarati card maker'],
              ['/invitation-maker/tamil', 'Tamil card maker'],
              ['/invitation-maker/telugu', 'Telugu card maker'],
              ['/invitation-maker', L('All languages', 'सभी भाषाएँ')],
            ]}
          />
          <FooterCol
            title={L('Company', 'कंपनी')}
            links={[
              ['/about', L('About', 'हमारे बारे में')],
              ['/contact', L('Contact', 'संपर्क')],
              ['/designer', L('Sell your designs', 'अपने डिज़ाइन बेचें'), L('Open', 'खुला')],
              ['/login', L('Log in', 'लॉग इन')],
              ['/signup', L('Sign up', 'साइन अप')],
            ]}
          />
          <FooterCol
            title={L('Help', 'मदद')}
            links={[
              ['/blog', L('Blog', 'ब्लॉग')],
              ['/blog/how-to-make-an-invitation-online', L('How to make an invitation', 'निमंत्रण कैसे बनाएँ')],
              ['/blog/wedding-card-matter-in-english', L('Wedding card matter', 'शादी कार्ड की मैटर')],
              ['/blog/e-invitation-for-wedding', L('Wedding e-invite guide', 'ई-निमंत्रण गाइड')],
              ['/blog/shadi-card-matter-in-hindi', L('Hindi card matter', 'हिन्दी कार्ड मैटर')],
              ['/faq', L('FAQ', 'सवाल-जवाब')],
              ['/blog/nyota-meaning', L('What “nyota” means', 'न्योता का अर्थ')],
            ]}
          />
        </div>
        <nav aria-label={L('All occasions', 'सभी अवसर')} className="sm:border-t sm:border-white/10 sm:py-8">
          <FooterGroup title={L('Invitations for every occasion', 'हर अवसर के निमंत्रण')}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/60 touch:gap-y-0">
            {OCCASION_PAGES.map((o) => (
              <li key={o.slug}>
                <Link href={lp(`/${o.slug}`)} className="transition-colors hover:text-white touch:inline-flex touch:min-h-9 touch:items-center">
                  {hi ? `${o.name.hi} निमंत्रण` : `${o.name.en} invitation`}
                </Link>
              </li>
            ))}
            {(
              [
                ['/ecard-maker', L('E-card maker', 'ई-कार्ड मेकर')],
                ['/party-invitation-maker', L('Party invitation maker', 'पार्टी निमंत्रण मेकर')],
                ['/indian-wedding-e-invite-maker', L('Indian weddings abroad', 'विदेश में भारतीय शादी')],
              ] as const
            ).map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="transition-colors hover:text-white touch:inline-flex touch:min-h-9 touch:items-center">
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={hi ? '/' : '/hi'} hrefLang={hi ? 'en' : 'hi'} lang={hi ? 'en' : 'hi'} className="transition-colors hover:text-white touch:inline-flex touch:min-h-9 touch:items-center">
                {hi ? 'English' : 'हिन्दी में'}
              </Link>
            </li>
          </ul>
          </FooterGroup>
        </nav>
        <div className="flex flex-col items-center justify-between gap-4 border-white/10 py-8 sm:border-t md:flex-row">
          <p className="text-sm text-white/55">
            © {new Date().getFullYear()} {BRAND.name}. {L('Made in India, for every family.', 'भारत में बना, हर परिवार के लिए।')}
          </p>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/55 [&_a]:touch:inline-flex [&_a]:touch:min-h-10 [&_a]:touch:items-center">
            <li>
              <Link href="/privacy" className="hover:text-white">{L('Privacy', 'निजता')}</Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white">{L('Terms', 'शर्तें')}</Link>
            </li>
            <li>
              <Link href="/refund-policy" className="hover:text-white">{L('Refunds', 'रिफ़ंड')}</Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<[string, string, string?]> }) {
  return (
    <FooterGroup title={title}>
      <ul className="flex flex-col gap-4 touch:gap-1 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-6">
        {links.map(([href, label, badge]) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex items-center gap-2 text-sm touch:min-h-10 text-white/60 transition-colors hover:text-white"
            >
              {label}
              {badge && (
                <span className="rounded-full bg-white px-2 py-0.5 text-xs text-black">
                  {badge}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </FooterGroup>
  );
}
