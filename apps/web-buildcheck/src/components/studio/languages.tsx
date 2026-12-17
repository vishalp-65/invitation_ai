import { LANGUAGES } from '@cardai/shared';
import { clsx } from 'clsx';
import Link from 'next/link';
import { Frame, Kicker } from './frame';
import { ArtImage } from './primitives';
import { reveal, revealStep } from './reveal';

/** Languages that have a wording guide on the blog (regional "card matter" searches). */
const GUIDES: Partial<Record<string, { slug: string; en: string; hi: string }>> = {
  hi: { slug: 'shadi-card-matter-in-hindi', en: 'Shadi card matter', hi: 'शादी कार्ड मैटर' },
  mr: { slug: 'marathi-lagna-patrika-matter', en: 'Lagna patrika matter', hi: 'लग्न पत्रिका मैटर' },
  gu: { slug: 'gujarati-kankotri-matter', en: 'Kankotri matter', hi: 'कंकोत्री मैटर' },
  en: { slug: 'wedding-card-matter-in-english', en: 'Wedding card matter', hi: 'शादी कार्ड मैटर' },
  ur: { slug: 'nikah-walima-invitation-wording', en: 'Nikah wording', hi: 'निकाह के शब्द' },
};

/** "Every language. Every tradition." — big language stat, design counts and all twelve languages. */
export function StudioLanguages({ hi }: { hi: boolean }) {

  return (
    <section id="languages" className="relative overflow-clip py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-10 sm:mb-16 lg:mb-20">
          <Kicker className={clsx('mb-8', reveal('none'))}>{hi ? 'भाषाएँ और परंपराएँ' : 'Languages & traditions'}</Kicker>
          <div className="grid items-stretch gap-8 lg:grid-cols-[auto_1fr] lg:gap-16">
            <ArtImage name="languages-sphere" collapse className={clsx('parallax aspect-square w-40 shrink-0 sm:w-48 lg:w-72 xl:w-80', reveal())} imgClassName="object-contain" />
            <div className="flex flex-col justify-center">
              <h2 className={clsx('display-xl', reveal())}>
                {hi ? 'हर भाषा।' : 'Every language.'}
                <br />
                <span className="text-ink-soft">{hi ? 'हर परंपरा।' : 'Every tradition.'}</span>
              </h2>
              <p className={clsx('mt-5 max-w-lg text-lg sm:mt-8 sm:text-xl leading-relaxed text-ink-soft', reveal('none'))}>
                {hi
                  ? 'हिन्दू, मुस्लिम, सिख, ईसाई, बंगाली, दक्षिण भारतीय। पवित्र चिह्न आपके अवसर की परंपरा से आते हैं, डिज़ाइन से नहीं।'
                  : 'Hindu, Muslim, Sikh, Christian, Bengali, South Indian. Sacred marks follow your occasion’s tradition, never the template.'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <div className={clsx('relative overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface p-6 sm:p-8 lg:col-span-2 lg:p-12', reveal())}>
            {/* Dots joined by lines that draw in and fade, kept clear of the words on the left */}
            <div aria-hidden className="absolute inset-y-0 right-0 w-1/2 opacity-70 max-sm:hidden">
              <svg className="absolute inset-0 h-full w-full">
                {Array.from({ length: 19 }, (_, k) => (
                  <line
                    key={k}
                    x1={`${10 + (k % 5) * 20}%`}
                    y1={`${10 + Math.floor(k / 5) * 25}%`}
                    x2={`${10 + ((k + 1) % 5) * 20}%`}
                    y2={`${10 + Math.floor((k + 1) / 5) * 25}%`}
                    className="draw-line"
                    style={{ animationDelay: `${k * 0.15}s` }}
                  />
                ))}
              </svg>
              {Array.from({ length: 20 }, (_, k) => (
                <span
                  key={k}
                  className="absolute size-1.5 rounded-full bg-rani"
                  style={{ left: `${10 + (k % 5) * 20}%`, top: `${10 + Math.floor(k / 5) * 25}%`, animation: `dot-pulse 2s ease-in-out ${k * 0.1}s infinite` }}
                />
              ))}
            </div>
            <div className="relative z-10">
              <div className="mb-4 flex items-baseline gap-3">
                <span className="font-display text-7xl leading-none sm:text-8xl lg:text-[10rem]">12</span>
                <span className="text-2xl text-ink-soft">{hi ? 'भाषाएँ' : 'languages'}</span>
              </div>
              <p className="max-w-md text-ink-soft sm:max-w-[18rem]">
                {hi ? 'हर लिपि सही जुड़ाक्षरों के साथ, जैसे छपे हुए कार्ड में।' : 'Every script shaped correctly, conjuncts and all, exactly like a printed card.'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:flex lg:flex-col">
            {[
              ['43', hi ? 'डिज़ाइन परिवार' : 'design families'],
              ['5×7″', hi ? 'प्रिंट-तैयार PDF' : 'print-ready PDF'],
            ].map(([v, l], k) => (
              <div key={l} className={clsx('rounded-[var(--radius-card)] border border-ink/10 bg-surface p-6 sm:p-8', reveal())} style={revealStep(k + 1)}>
                <span className="font-display text-4xl sm:text-5xl lg:text-6xl">{v}</span>
                <span className="mt-2 block text-sm text-ink-soft">{l}</span>
              </div>
            ))}
          </div>
        </div>

        {/* All twelve, in their own script. Where we have a wording guide for the language, it links there. */}
        <ul className={clsx('mt-6 grid grid-cols-2 gap-px sm:mt-12 overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-ink/10 sm:grid-cols-3 lg:grid-cols-6', reveal('none'))}>
          {LANGUAGES.map((l) => {
            const guide = GUIDES[l.code];
            const body = (
              <>
                <span lang={l.code} dir={l.code === 'ur' ? 'rtl' : undefined} className="block text-xl font-medium">
                  {l.nativeName}
                </span>
                <span className="mt-1 block text-sm text-ink-soft">{l.name}</span>
                {guide && <span className="mt-2 block font-mono text-[0.6875rem] text-rani">{hi ? guide.hi : guide.en}</span>}
              </>
            );
            return (
              <li key={l.code} className="bg-ivory">
                {guide ? (
                  <Link href={`/blog/${guide.slug}`} className="block h-full p-4 transition-colors hover:bg-ink/[0.04] sm:p-5">
                    {body}
                  </Link>
                ) : (
                  <div className="h-full p-4 sm:p-5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Frame>
    </section>
  );
}
