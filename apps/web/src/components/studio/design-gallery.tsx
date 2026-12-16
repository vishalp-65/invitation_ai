'use client';

import { clsx } from 'clsx';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { localePath } from '@/i18n/site';
import { CardShot, Frame, Kicker } from './primitives';
import { reveal } from './reveal';

interface Group {
  id: string;
  en: string;
  hi: string;
  /** Occasion landing page for this group (internal link for search engines and people). */
  href: string;
  linkEn: string;
  linkHi: string;
  /** Ids of /public/showcase/<id>.jpg renders. */
  cards: string[];
}

const GROUPS: Group[] = [
  {
    id: 'wedding',
    en: 'Wedding',
    hi: 'शादी',
    href: '/wedding-invitation',
    linkEn: 'Wedding invitation cards',
    linkHi: 'शादी के निमंत्रण कार्ड',
    cards: ['raat-mahal-maroon', 'sheesh-mahal-navy', 'raat-ki-rani-onyx', 'gulab-ring-blush', 'neel-gulab-dusty-blue', 'genda-jharokha-maroon'],
  },
  {
    id: 'haldi',
    en: 'Haldi & Mehndi',
    hi: 'हल्दी और मेहंदी',
    href: '/haldi-invitation',
    linkEn: 'Haldi invitation cards',
    linkHi: 'हल्दी के निमंत्रण',
    cards: ['haldi-rasam-mustard', 'haldi-mehndi-jade', 'genda-phool-marigold', 'haldi-genda-saffron', 'haldi-sunshine-butter', 'genda-mandap-peach'],
  },
  {
    id: 'nikah',
    en: 'Nikah',
    hi: 'निकाह',
    href: '/nikah-invitation',
    linkEn: 'Nikah invitation cards',
    linkHi: 'निकाह के निमंत्रण',
    cards: ['sunehri-nikah-emerald', 'noor-e-nikah-navy', 'sunehri-nikah-wine', 'noor-arch-sage', 'noor-e-nikah-onyx', 'sunehri-nikah-teal'],
  },
  {
    id: 'birthday',
    en: 'Birthday & baby',
    hi: 'जन्मदिन और बच्चे',
    href: '/birthday-invitation',
    linkEn: 'Birthday invitation cards',
    linkHi: 'जन्मदिन के निमंत्रण',
    cards: ['gubbare-ice-blue', 'chanda-mama-baby-pink', 'gubbare-mint', 'chanda-mama-navy', 'gubbare-lavender', 'chanda-mama-lavender'],
  },
  {
    id: 'home',
    en: 'Griha Pravesh & Puja',
    hi: 'गृह प्रवेश और पूजा',
    href: '/griha-pravesh-invitation',
    linkEn: 'Griha pravesh invitation cards',
    linkHi: 'गृह प्रवेश के निमंत्रण',
    cards: ['kamal-deep-champagne', 'kamal-deep-kumkum', 'griha-pravesh-kalash', 'kamal-deep-emerald', 'kasavu-cream', 'genda-jharokha-temple'],
  },
  {
    id: 'party',
    en: 'Parties',
    hi: 'पार्टी',
    href: '/anniversary-invitation',
    linkEn: 'Anniversary & party invitations',
    linkHi: 'सालगिरह और पार्टी के निमंत्रण',
    cards: ['sunehri-shaam-onyx', 'mehfil-emerald', 'mr-mrs-navy', 'save-the-date-sage', 'tasveer-blush', 'gulistan-dusty-rose'],
  },
];

/** "raat-mahal-maroon" → "Raat Mahal, maroon" (design family, then colourway). */
function designName(id: string) {
  const parts = id.split('-');
  const colour = parts.length > 2 ? parts.pop()! : '';
  const family = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  return colour ? `${family}, ${colour}` : family;
}

/**
 * Real design renders grouped by function. One row at a time keeps it scannable; each tile opens the
 * design in the gallery, and each group links to its occasion page.
 */
/** `hidden`: template ids an admin removed from the catalogue (they leave the landing demos too). */
export function StudioDesignGallery({ hi, hidden = [] }: { hi: boolean; hidden?: readonly string[] }) {
  const [active, setActive] = useState(GROUPS[0]!.id);
  const group = GROUPS.find((g) => g.id === active) ?? GROUPS[0]!;
  const cards = useMemo(() => {
    const off = new Set(hidden);
    return group.cards.filter((id) => !off.has(id));
  }, [group, hidden]);
  const loc = hi ? 'hi' : 'en';

  return (
    <section id="designs" aria-labelledby="designs-title" className="relative overflow-clip py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-10 grid items-end gap-6 lg:mb-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Kicker className="mb-6">{hi ? 'डिज़ाइन' : 'Designs'}</Kicker>
            <h2 id="designs-title" className={clsx('display-md', reveal())}>
              {hi ? 'हर रस्म के लिए' : 'Invitation designs'}
              <br />
              <span className="text-ink-soft">{hi ? 'निमंत्रण डिज़ाइन।' : 'for every function.'}</span>
            </h2>
          </div>
          <p className={clsx('text-lg leading-relaxed text-ink-soft lg:col-span-5 lg:pb-2', reveal('sm'))}>
            {hi
              ? 'चित्रित महल, गेंदे के फूल, लालटेन और कमल। हर डिज़ाइन कई रंगों में, और आपकी भाषा की लिपि में सही-सही छपा हुआ।'
              : 'Painted palaces, marigolds, lanterns and lotus. Every design comes in several colourways and sets your script correctly, from Devanagari to Tamil.'}
          </p>
        </div>

        <div role="tablist" aria-label={hi ? 'अवसर के हिसाब से डिज़ाइन' : 'Designs by occasion'} className="-mx-5 mb-8 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={g.id === active}
              aria-controls="designs-panel"
              onClick={() => setActive(g.id)}
              className={clsx(
                'press h-10 shrink-0 rounded-full border px-4 text-sm transition-colors',
                g.id === active ? 'border-primary bg-primary text-on-primary' : 'border-ink/15 text-ink-soft hover:border-ink/40 hover:text-ink',
              )}
            >
              {hi ? g.hi : g.en}
            </button>
          ))}
        </div>

        <ul id="designs-panel" role="tabpanel" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {cards.map((id, k) => (
            <li key={id} className="animate-fade-up" style={{ animationDelay: `${k * 50}ms` }}>
              <Link href={`/templates?design=${id}`} className="group block" aria-label={`${designName(id)} — ${hi ? 'डिज़ाइन देखें' : 'preview design'}`}>
                <div className="overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-ink/[0.03]">
                  <CardShot
                    id={id}
                    alt={`${hi ? group.hi : group.en} ${hi ? 'निमंत्रण कार्ड डिज़ाइन' : 'invitation card design'}: ${designName(id)}`}
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 200px"
                    className="w-full transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.04]"
                  />
                </div>
                <span className="mt-2 block truncate text-sm text-ink-soft transition-colors group-hover:text-ink">{designName(id)}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/templates"
            className="press group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
          >
            {hi ? 'सभी 140+ डिज़ाइन देखें' : 'See all 140+ designs'}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
          <Link
            href={localePath(group.href, loc)}
            className="tap-pad text-sm text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
          >
            {hi ? group.linkHi : group.linkEn}
          </Link>
        </div>
      </Frame>
    </section>
  );
}
