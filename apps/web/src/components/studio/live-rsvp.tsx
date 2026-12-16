'use client';

import { clsx } from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { Counter, DotWave, Frame, useOnScreen } from './primitives';
import { reveal, revealGrow, revealStep } from './reveal';

/** IST clock that re-renders only itself, and only while on screen. */
function IstClock() {
  const ref = useRef<HTMLSpanElement>(null);
  const live = useOnScreen(ref);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    if (!live) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [live]);
  return (
    <span className="font-mono text-sm tabular-nums text-ink-soft">
      {now ? `${now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' })} IST` : ''}
    </span>
  );
}

/**
 * "Live on the big day": the RSVP dashboard of an example wedding, shown with a ticking IST clock.
 * Numbers are clearly labelled as an example event, not platform totals.
 */
export function StudioLiveRsvp({ hi }: { hi: boolean }) {

  const functions = hi
    ? [
        ['हल्दी', 186],
        ['संगीत', 241],
        ['शादी', 287],
      ]
    : [
        ['Haldi', 186],
        ['Sangeet', 241],
        ['Wedding', 287],
      ];

  return (
    <section className="relative overflow-clip py-16 sm:py-24 lg:py-32">
      {/* Dot grid backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 [background-image:radial-gradient(color-mix(in_srgb,var(--color-ink)_9%,transparent)_1.2px,transparent_1.4px)] [background-size:60px_60px]" />
      <Frame>
        <div className="mb-10 sm:mb-16 lg:mb-20 lg:w-2/3">
          <div className="mb-6 flex items-center gap-4">
            <span className="flex items-center gap-2 rounded-full bg-gold/10 px-3 py-1 font-mono text-xs text-gold">
              <span className="size-2 animate-pulse rounded-full bg-gold" />
              LIVE
            </span>
            <IstClock />
          </div>
          <h2 className={clsx('display-xl', reveal())}>
            {hi ? 'हर जवाब,' : 'Every reply,'}
            <br />
            <span className="text-ink-soft">{hi ? 'तुरंत आपकी सूची में।' : 'live in your list.'}</span>
          </h2>
          <p className={clsx('mt-5 max-w-xl text-lg sm:mt-8 sm:text-xl leading-relaxed text-ink-soft', reveal('none'))}>
            {hi
              ? 'मेहमान लिंक खोलते हैं, हर समारोह के लिए हाँ या ना कहते हैं, गिनती और खाने की पसंद बताते हैं। आपको कैटरर के लिए तैयार सूची मिलती है।'
              : 'Guests open the link, say yes or no to each function, and add headcount and meal choice. You get a list ready for the caterer.'}
          </p>
        </div>

        <p className="mb-4 font-mono text-xs uppercase tracking-widest text-ink-soft">{hi ? 'उदाहरण · राहुल और प्रिया की शादी' : 'Example event · Rahul & Priya’s wedding'}</p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6">
          <div className={clsx('rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 sm:p-8 lg:p-10', reveal('lg'))}>
            <div className="mb-4 font-display text-5xl tracking-tight lg:text-7xl">
              <Counter to={342} />
            </div>
            <div className="mb-6">
              <DotWave height={36} seed={0} />
            </div>
            <div className="mb-2 sm:text-lg">{hi ? 'मेहमानों को भेजा गया' : 'Guests invited'}</div>
            <div className="font-mono text-xs text-ink-soft sm:text-sm">{hi ? '3 WhatsApp ग्रुप + 41 सीधे लिंक' : '3 WhatsApp groups + 41 direct links'}</div>
          </div>
          <div className={clsx('flex flex-col justify-between gap-6 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 sm:p-8', reveal('lg'))} style={revealStep(1)}>
            <div>
              <div className="mb-2 font-mono text-xs text-ink-soft sm:text-sm">{hi ? '3 समारोह' : 'across 3 functions'}</div>
              <div className="mb-3">{hi ? 'आ रहे हैं' : 'Coming'}</div>
              <DotWave height={24} accent seed={1} />
            </div>
            <div className="font-display text-5xl tracking-tight">
              <Counter to={287} />
              <span className="text-ink-soft max-sm:text-2xl">/342</span>
            </div>
          </div>
          <div className={clsx('flex flex-col justify-between gap-6 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 max-lg:col-span-2 sm:p-8', reveal('lg'))} style={revealStep(2)}>
            <div className="w-full">
              <div className="mb-2 font-mono text-xs text-ink-soft sm:text-sm">{hi ? 'हर समारोह' : 'per function'}</div>
              <ul className="mt-4 flex flex-col gap-4">
                {functions.map(([name, n]) => (
                  <li key={name as string}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span>{name}</span>
                      <span className="font-mono text-ink-soft">{n}</span>
                    </div>
                    <div className="h-1 overflow-clip rounded-full bg-ink/10">
                      <div className={`h-1 rounded-full bg-leaf ${revealGrow}`} style={{ width: `${((n as number) / 342) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className={clsx('mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-ink/10 pt-6 sm:mt-16 sm:gap-x-12 sm:gap-y-4 sm:pt-8 font-mono text-sm text-ink-soft', reveal('none'))}>
          <span>{hi ? 'खाने की पसंद' : 'Meal preference'}</span>
          <span>{hi ? 'मेहमानों की गिनती' : 'Headcount'}</span>
          <span>{hi ? 'रुकने और यात्रा की जानकारी' : 'Travel & stay'}</span>
          <span>{hi ? 'CSV डाउनलोड' : 'CSV export'}</span>
          <span className="text-ink">{hi ? 'हर मेहमान की अपनी लिंक' : 'Personal link per guest'}</span>
        </div>
      </Frame>
    </section>
  );
}
