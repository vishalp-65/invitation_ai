'use client';

import { ArrowRight, Check } from 'lucide-react';
import Image from 'next/image';
import { useOffers } from '@/lib/offers';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { isLite } from '@/lib/perf';
import { useOnScreen, useTicker } from './primitives';

const STOPS = ['#eca8d6', '#a78bfa', '#67e8f9', '#fbbf24', '#eca8d6'];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (pos: number) => {
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, STOPS.length - 1);
  const t = pos - lo;
  const [r1, g1, b1] = hex(STOPS[lo]!);
  const [r2, g2, b2] = hex(STOPS[hi]!);
  return `rgb(${Math.round(r1! + (r2! - r1!) * t)},${Math.round(g1! + (g2! - g1!) * t)},${Math.round(b1! + (b2! - b1!) * t)})`;
};

/**
 * Indic scripts shape conjuncts and matras across characters, so splitting them into separate
 * spans breaks the text. Those words animate as one unit; Latin words go letter by letter.
 */
const units = (word: string) => (/[ऀ-෿]/.test(word) ? [word] : Array.from(word));

/**
 * A word whose letters sharpen out of a blur one after another, tinted with the gradient, then
 * settle to white. The motion is pure CSS (`.letter-in` + per-letter delay); React only flips the
 * tint off once per word.
 */
function BlurWord({ word }: { word: string }) {
  const letters = units(word);
  const [tinted, setTinted] = useState(true);
  useEffect(() => {
    setTinted(true);
    const id = setTimeout(() => setTinted(false), 45 * letters.length + 700);
    return () => clearTimeout(id);
  }, [word, letters.length]);
  const whole = letters.length === 1;
  return (
    <>
      {letters.map((ch, i) => (
        <span
          key={`${word}-${i}`}
          className={whole && tinted ? 'letter-in word-gradient' : 'letter-in'}
          style={{
            animationDelay: `${i * 45}ms`,
            color: whole || !tinted ? '#fff' : mix((i / Math.max(letters.length - 1, 1)) * (STOPS.length - 1)),
          }}
        >
          {ch}
        </span>
      ))}
    </>
  );
}

/** Occasions offered as one-tap starts in the hero (the most searched first). */
const QUICK_START = [
  { type: 'wedding', en: 'Wedding', hi: 'शादी' },
  { type: 'engagement', en: 'Engagement', hi: 'सगाई' },
  { type: 'birthday', en: 'Birthday', hi: 'जन्मदिन' },
  { type: 'griha-pravesh', en: 'Griha Pravesh', hi: 'गृह प्रवेश' },
  { type: 'puja', en: 'Puja', hi: 'पूजा' },
  { type: 'haldi', en: 'Haldi', hi: 'हल्दी' },
] as const;

/** Real design renders fanned on the right of the hero (desktop): left, right, centre (front). */
const HERO_FAN = [
  { id: 'sheesh-mahal-emerald', alt: 'Hindi wedding invitation card with a gold Ganesha under an emerald arch', pos: '-rotate-[9deg] -translate-x-[58%] translate-y-8' },
  { id: 'gubbare-ice-blue', alt: 'First birthday invitation card with blue balloons', pos: 'rotate-[9deg] translate-x-[58%] translate-y-8' },
  { id: 'raat-mahal-maroon', alt: 'Wedding invitation card with a maroon palace arch and lanterns', pos: 'z-10' },
] as const;

/**
 * Full-screen hero: background video, a keyword-led h1, a large headline with a rotating occasion,
 * one primary CTA, one-tap occasion starts and the three reassurances people ask about first
 * (free?, app?, price?). Desktop shows real designs on the right so the product is visible at once.
 * Always dark (it sits on video).
 * Performance: poster paints immediately, phones get a 960px file, the video only loads once the
 * hero is on screen, pauses when scrolled away, and stays a still image for reduced motion / data saver.
 */
export function StudioHero({ hi, cta, whatsappHref, fromPrice }: { hi: boolean; cta: string; whatsappHref: string | null; fromPrice: string }) {
  // Admin can replace the hero video and poster (Settings → Media) without a deploy.
  const media = useOffers().data?.media ?? {};
  const words = hi ? ['शादी', 'सगाई', 'जन्मदिन', 'गृह प्रवेश', 'पूजा'] : ['wedding', 'engagement', 'birthday', 'griha pravesh', 'puja'];
  const [i, setI] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScreen = useOnScreen(sectionRef);
  useTicker(() => setI((n) => (n + 1) % words.length), 2600, onScreen);

  // Play only while visible; skip video entirely for reduced motion or Save-Data.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const slow = /(^|-)(2g|3g)$/.test((navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType ?? '');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || saveData || slow || isLite()) return;
    if (!onScreen) {
      v.pause();
      return;
    }
    if (v.preload !== 'none') {
      v.play().catch(() => {});
      return;
    }
    // First play: wait until the page has loaded and the main thread is idle, so on phones (where the
    // hero is on screen at once) the video doesn't compete with the headline, fonts and first designs.
    let cancelled = false;
    let idle = 0;
    const start = () => {
      if (cancelled) return;
      v.preload = 'auto';
      v.load();
      v.play().catch(() => {});
    };
    const later = () => {
      idle = 'requestIdleCallback' in window ? window.requestIdleCallback(start, { timeout: 2500 }) : Number(setTimeout(start, 1200));
    };
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', later);
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, [onScreen]);

  // A CSS entrance, not a hydration-gated one: the headline (the page's LCP element) paints with the
  // HTML instead of staying invisible until React has loaded. Reduced motion is handled globally.
  const fade = (d = '') => `animate-fade-up ${d}`;

  return (
    <section ref={sectionRef} className="hero-scroll relative flex min-h-[100svh] flex-col overflow-clip bg-black text-white [color-scheme:dark]">
      <div className="hero-media absolute inset-0">
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          poster={media['hero.poster'] ?? '/video/hero-poster.jpg'}
          aria-hidden
          key={`${media['hero.video'] ?? ''}${media['hero.video_sm'] ?? ''}`}
          className="h-full w-full object-cover object-[70%_center] opacity-70 sm:object-center"
        >
          <source src={media['hero.video_sm'] ?? '/video/hero-sm.mp4'} media="(max-width: 900px)" />
          <source src={media['hero.video'] ?? '/video/hero.mp4'} />
        </video>
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/10 max-sm:bg-black/55" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/80" />
      </div>

      {/* Faint grid (one gradient layer instead of 18 divs) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-15 [background-image:linear-gradient(rgb(255_255_255/0.1)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.1)_1px,transparent_1px)] [background-size:8.33%_12.5%]"
      />

      <div className="hero-copy relative z-10 mx-auto grid w-full max-w-[1400px] flex-1 items-center gap-10 px-5 pb-10 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:px-12 lg:pb-14 lg:pt-32">
        <div>
          {/* The visible, keyword-matched h1. The big rotating headline below is display only: inside an
              h1 its letter spans would read as "for your w e d d i n g". */}
          <h1 className={`mb-5 flex items-center gap-3 text-sm font-medium text-white/80 sm:mb-7 sm:text-base ${fade()}`}>
            <span aria-hidden className="h-px w-8 shrink-0 bg-white/40" />
            {hi ? 'निमंत्रण कार्ड, वीडियो और RSVP वेबसाइट मेकर, फ्री में शुरू करें' : 'Invitation card, video & RSVP website maker, free to start'}
          </h1>
          <div className={`display-hero text-white ${fade('[animation-delay:100ms]')}`}>
            {hi ? (
              <>
                <span aria-hidden className="block">सुंदर निमंत्रण,</span>
                <span aria-hidden className="block">
                  <span className="relative inline-block whitespace-nowrap">
                    <BlurWord word={words[i]!} />
                  </span>{' '}
                  के लिए
                </span>
              </>
            ) : (
              <>
                <span aria-hidden className="block">Beautiful invites</span>
                <span aria-hidden className="block">
                  for your{' '}
                  <span className="relative inline-block whitespace-nowrap">
                    <BlurWord word={words[i]!} />
                  </span>
                </span>
              </>
            )}
          </div>
          <p className={`mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:mt-8 sm:text-lg ${fade('[animation-delay:200ms]')}`}>
            {hi
              ? 'नाम, तारीख़ और जगह एक बार भरिए। मिलेगा छपाई जैसा कार्ड, WhatsApp वीडियो और RSVP वेबसाइट, हिन्दी या 12 भारतीय भाषाओं में, दो मिनट में।'
              : 'Fill in names, dates and venue once. Get a print-quality card, a WhatsApp video invite and an RSVP website, in English, Hindi or 10 more Indian languages, in about two minutes.'}
          </p>

          {/* Phones: the big fan on the right is hidden, so show the product in the first screen as a small fan. */}
          <div aria-hidden className={`relative mx-auto mt-6 h-[196px] w-full max-w-[320px] lg:hidden ${fade('[animation-delay:250ms]')}`}>
            {HERO_FAN.map((c) => (
              <Image
                key={c.id}
                src={`/showcase/${c.id}.jpg`}
                alt=""
                width={216}
                height={384}
                sizes="96px"
                priority={c.id === 'raat-mahal-maroon'}
                className={`absolute left-1/2 top-0 aspect-[9/16] w-[28%] -ml-[14%] border border-white/15 object-cover ${c.pos}`}
              />
            ))}
          </div>

          <div className={`mt-6 flex flex-col gap-3 sm:mt-10 sm:flex-row ${fade('[animation-delay:300ms]')}`}>
            <Link
              href="/create"
              className="press group inline-flex h-13 items-center justify-center gap-2 rounded-full bg-white px-8 text-base font-medium text-black transition-colors hover:bg-white/90 sm:h-14"
            >
              {cta}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-13 items-center justify-center gap-2 rounded-full border border-white/25 px-8 text-base text-white transition-colors hover:bg-white/10 sm:h-14"
              >
                <WhatsAppIcon className="size-[18px] text-whatsapp" />
                {hi ? 'WhatsApp पर बनाएँ' : 'Make it on WhatsApp'}
              </a>
            ) : (
              <Link
                href="/templates"
                className="press inline-flex h-13 items-center justify-center gap-2 rounded-full border border-white/25 px-8 text-base text-white transition-colors hover:bg-white/10 sm:h-14"
              >
                {hi ? 'डिज़ाइन देखें' : 'Browse designs'}
              </Link>
            )}
          </div>

          {/* Reassurance: the three questions people ask before they start. */}
          <ul className={`mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/65 ${fade('[animation-delay:350ms]')}`}>
            {(hi
              ? ['बनाना मुफ़्त', 'मेहमानों को ऐप नहीं चाहिए', `HD ${fromPrice} से`]
              : ['Free to make', 'No app for guests', `HD from ${fromPrice}`]
            ).map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-white/80" aria-hidden />
                {t}
              </li>
            ))}
          </ul>

          {/* One-tap starts: the occasion is filled in, so the maker opens on the details step. */}
          <nav aria-label={hi ? 'अवसर चुनकर शुरू करें' : 'Start with an occasion'} className={`mt-9 ${fade('[animation-delay:400ms]')}`}>
            <p className="mb-3 font-mono text-xs text-white/50">{hi ? 'क्या मना रहे हैं?' : 'What are you celebrating?'}</p>
            <ul className="flex flex-wrap gap-2">
              {QUICK_START.map((o) => (
                <li key={o.type}>
                  <Link
                    href={`/create?type=${o.type}`}
                    className="press inline-flex h-10 items-center rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm text-white/90 transition-colors hover:border-white/40 hover:bg-white/15"
                  >
                    {hi ? o.hi : o.en}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/templates"
                  className="press inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm text-white/60 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
                >
                  {hi ? 'सभी अवसर' : 'All occasions'}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* The product itself: real designs, plus an example of the live RSVP count. */}
        <div aria-hidden className={`relative hidden h-[460px] lg:block xl:h-[520px] ${fade('[animation-delay:250ms]')}`}>
          <div className="absolute inset-0 flex items-center justify-center">
            {HERO_FAN.map((c) => (
              <Image
                key={c.id}
                src={`/showcase/${c.id}.jpg`}
                alt=""
                width={432}
                height={768}
                sizes="220px"
                className={`absolute aspect-[9/16] w-[46%] max-w-[230px] border border-white/15 object-cover ${c.pos}`}
              />
            ))}
          </div>
          <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-black/70 py-2 pl-2 pr-5 backdrop-blur-md">
            <span className="grid size-9 place-items-center rounded-full bg-white text-sm font-semibold text-black">142</span>
            <span className="text-sm leading-tight">
              {hi ? 'मेहमान आ रहे हैं' : 'guests coming'}
              <span className="block font-mono text-[0.6875rem] text-white/50">{hi ? 'उदाहरण · लाइव RSVP' : 'Example · live RSVP'}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
