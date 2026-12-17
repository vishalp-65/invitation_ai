'use client';

import { SHOWCASE } from '@cardai/shared';
import { Clapperboard, Globe, ImageIcon, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { OccasionChips } from './occasion-chips';
import { Resources } from './resources';

// ---------------------------------------------------------------- Empty state

const FIRST_STEPS = [
  ['pick', 'pickHint'],
  ['names', 'namesHint'],
  ['shareStep', 'shareStepHint'],
] as const;

const OUTPUTS = [
  { Icon: ImageIcon, k: 'card', d: 'cardHint' },
  { Icon: Clapperboard, k: 'video', d: 'videoHint' },
  { Icon: Globe, k: 'site', d: 'siteHint' },
] as const;

export function EmptyState() {
  const t = useTranslations('home');
  return (
    <>
      <section className="mt-10 grid overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-center p-6 sm:p-12">
          <h2 className="max-w-[14em] text-balance text-3xl sm:text-4xl">{t('first')}</h2>
          <ol className="mt-6 grid gap-3">
            {FIRST_STEPS.map(([step, hint], k) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-ink/20 text-xs tabular-nums">
                  {k + 1}
                </span>
                <p className="text-sm">
                  {t(step)}
                  <span className="block text-ink-soft">{t(hint)}</span>
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-ink-soft">{t('celebrating')}</p>
          <div className="mt-3">
            <OccasionChips />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/create"
              className="press inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-on-primary hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden />
              {t('somethingElse')}
            </Link>
            <p className="text-[0.8125rem] text-ink-soft">{t('freeNote')}</p>
          </div>
        </div>
        <div className="relative hidden min-h-80 overflow-clip bg-black lg:block" aria-hidden>
          {[
            [SHOWCASE.hero[0], '-rotate-6 left-[12%] top-[18%]'],
            [SHOWCASE.hero[1], 'rotate-6 right-[12%] top-[18%]'],
            [SHOWCASE.hero[2], 'left-1/2 top-[10%] -ml-[4.5rem] z-10'],
          ].map(([id, cls]) => (
            <Image
              key={id}
              src={`/showcase/${id}.jpg`}
              alt=""
              width={432}
              height={768}
              sizes="144px"
              className={`absolute w-36 border border-white/10 object-cover ${cls}`}
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black to-transparent" />
        </div>
      </section>

      <section aria-labelledby="outputs-title" className="mt-10">
        <h2 id="outputs-title" className="text-sm font-medium">
          {t('threeWays')}
        </h2>
        <ul className="mt-4 grid border-l border-t border-ink/10 sm:grid-cols-3">
          {OUTPUTS.map(({ Icon, k, d }) => (
            <li key={k} className="flex gap-3 border-b border-r border-ink/10 p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
              <div>
                <p className="text-sm font-medium">{t(k)}</p>
                <p className="mt-1 text-sm text-ink-soft">{t(d)}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Resources showStart={false} />
    </>
  );
}
