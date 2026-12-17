import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Frame, Kicker } from './primitives';

type Design = {
  id: string;
  name: string;
  nameHi: string;
  line: string;
  lineHi: string;
  /** Card background, ink and arrow colours, taken from the design itself. */
  bg: string;
  fg: string;
  accent: string;
};

// Screenshots in /public/landing/sites, captured from /dev/sites?d=<id>&open=0 at 412×915.
const DESIGNS: Design[] = [
  {
    id: 'raat-mahal',
    name: 'Raat Mahal',
    nameHi: 'रात महल',
    line: 'Palace arches, hanging lanterns and falling petals for the wedding night.',
    lineHi: 'महल के मेहराब, झूलती लालटेनें और गिरती पंखुड़ियाँ, शादी की रात के लिए।',
    bg: '#5B0F1B',
    fg: '#F7EEDC',
    accent: '#B8862F',
  },
  {
    id: 'gulab-ring',
    name: 'Gulab Ring',
    nameHi: 'गुलाब रिंग',
    line: 'A ring of soft roses in blush and gold, for a light, romantic day.',
    lineHi: 'गुलाबी और सुनहरे गुलाबों की माला, हल्के रोमांटिक दिन के लिए।',
    bg: '#F7E1E6',
    fg: '#5E1426',
    accent: '#A8243A',
  },
  {
    id: 'raat-ki-rani',
    name: 'Raat ki Rani',
    nameHi: 'रात की रानी',
    line: 'Gold on black with drifting sparkles, for a sangeet or reception.',
    lineHi: 'काले पर सुनहरा और चमकते सितारे, संगीत या रिसेप्शन के लिए।',
    bg: '#17120F',
    fg: '#E9D49A',
    accent: '#9C7A22',
  },
  {
    id: 'haldi-rasam',
    name: 'Haldi Rasam',
    nameHi: 'हल्दी रस्म',
    line: 'Marigold strings and turmeric yellow, made for the haldi morning.',
    lineHi: 'गेंदे की लड़ियाँ और हल्दी का पीला, हल्दी की सुबह के लिए।',
    bg: '#FFE89A',
    fg: '#5A2E05',
    accent: '#C05A08',
  },
];

const FEATURES = [
  ['Every function', 'हर समारोह'],
  ['Venue map', 'नक्शा'],
  ['Countdown', 'काउंटडाउन'],
  ['RSVP', 'RSVP'],
  ['Gallery', 'गैलरी'],
  ['Music', 'संगीत'],
] as const;

/**
 * "Your own invite website": four real site designs side by side, each framed as a phone on its own
 * colour. One screen tall (it used to be a ~3,400px scroll-pinned deck), with nothing to scroll through.
 */
export function StudioSiteDeck({ hi }: { hi: boolean }) {
  return (
    <section id="websites" aria-labelledby="websites-title" className="py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-10 grid gap-6 lg:mb-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Kicker className="mb-6">{hi ? 'वेबसाइट' : 'Websites'}</Kicker>
            <h2 id="websites-title" className="display-md">
              <span className="sr-only">
                {hi ? 'हर निमंत्रण की अपनी RSVP वेडिंग वेबसाइट' : 'Every invitation gets its own RSVP wedding website'}
              </span>
              <span aria-hidden>
                {hi ? 'हर निमंत्रण की' : 'Every invite gets'}
                <br />
                <span className="text-ink-soft">{hi ? 'अपनी वेबसाइट।' : 'its own website.'}</span>
              </span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-lg leading-relaxed text-ink-soft">
              {hi
                ? 'एक लिंक में सारे फ़ंक्शन, स्थान का नक्शा, काउंटडाउन और RSVP। मेहमान फ़ोन पर खोलें, और कुछ इंस्टॉल न करना पड़े।'
                : 'One link with every function, the venue map, a countdown and RSVP. Guests open it on their phone, with nothing to install.'}
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {FEATURES.map(([en, h]) => (
                <li key={en} className="rounded-full border border-ink/15 px-3 py-1 font-mono text-xs text-ink-soft">
                  {hi ? h : en}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {DESIGNS.map((d) => (
            <li key={d.id} className="w-[72%] shrink-0 snap-start sm:w-auto">
              <Link
                href="/templates?format=website"
                className="group flex h-full flex-col overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface"
                aria-label={`${d.name} ${hi ? 'वेबसाइट डिज़ाइन' : 'website design'}: ${hi ? d.lineHi : d.line}`}
              >
                <div className="relative flex aspect-[4/5] items-end justify-center overflow-clip pt-8" style={{ background: d.bg }}>
                  <div
                    className="w-[64%] overflow-clip rounded-t-[22px] border-[5px] border-b-0 transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:-translate-y-2"
                    style={{ borderColor: d.fg }}
                  >
                    <Image
                      src={`/landing/sites/${d.id}.webp`}
                      alt=""
                      width={520}
                      height={1099}
                      sizes="(min-width: 1024px) 200px, (min-width: 640px) 40vw, 50vw"
                      className="block h-auto w-full"
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <h3 className="font-display text-2xl leading-tight">{hi ? d.nameHi : d.name}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{hi ? d.lineHi : d.line}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/create?type=wedding"
            className="press group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
          >
            {hi ? 'अपनी वेबसाइट बनाइए' : 'Make your website'}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
          <Link
            href="/templates?format=website"
            className="tap-pad text-sm text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
          >
            {hi ? 'सभी वेबसाइट डिज़ाइन देखें' : 'See all website designs'}
          </Link>
        </div>
      </Frame>
    </section>
  );
}
