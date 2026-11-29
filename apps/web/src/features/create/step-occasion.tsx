'use client';

import { BUILTIN_TEMPLATES, EVENT_TYPES, OCCASION_GROUPS, upcomingFestivals, type EventTypeId, LANGUAGES, type LanguageCode } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowRight, Check, ChevronDown, ImagePlus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Select } from '@/components/ui/field';
import { useDraft } from './draft-store';
import { CardUpload } from './scan/card-upload';
import { useScanPhotos } from './scan/scan-photos';

/** What most people make: shown first, the rest one tap away. */
const POPULAR: EventTypeId[] = ['wedding', 'engagement', 'birthday', 'griha-pravesh', 'baby-shower', 'naming-ceremony', 'puja', 'anniversary'];

/** How many designs each occasion has (shown under its name). */
const DESIGN_COUNT = new Map(EVENT_TYPES.map((e) => [e.id, BUILTIN_TEMPLATES.filter((t) => t.eventTypes === 'all' || (t.eventTypes as string[]).includes(e.id)).length]));

/**
 * Step 1: one tap on an occasion moves on. The card language sits beside the heading (it starts in
 * the site's language), and a printed card can be scanned instead from a one-line opener.
 */
export function StepOccasion({ onPicked, onScanned }: { onPicked: () => void; onScanned: () => void }) {
  const d = useDraft();
  const t = useTranslations('create');
  const hasPhotos = useScanPhotos((s) => s.photos.length > 0);
  const [scanOpen, setScanOpen] = useState(hasPhotos);
  // A draft for a less common occasion opens with the full list, so its tile is visible.
  const coming = useMemo(() => upcomingFestivals(new Date(), 4), []);
  const [all, setAll] = useState(!POPULAR.includes(d.type) && !coming.includes(d.type) && d.step > 0);

  // Plain occasion buttons, not card art: designs are chosen once, later, with the user's own names on them.
  const tile = (id: EventTypeId) => {
    const e = EVENT_TYPES.find((x) => x.id === id)!;
    const on = d.type === e.id;
    return (
      <li key={e.id}>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => {
            d.setType(e.id);
            onPicked();
          }}
          className={clsx(
            'press flex h-full min-h-[4rem] w-full items-center gap-2 rounded-[var(--radius-card)] border px-3 py-2.5 text-left transition-colors sm:min-h-[4.5rem] sm:gap-3 sm:px-4 sm:py-3',
            on ? 'border-ink bg-ink/[0.04]' : 'border-ink/10 hover:border-ink/40 hover:bg-ink/[0.02]',
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[0.95rem] leading-snug">{t(`occ.${e.id}`)}</span>
            <span className="font-mono text-[0.6875rem] text-ink-soft">{t('designCount', { n: DESIGN_COUNT.get(e.id) ?? 0 })}</span>
          </span>
          {on ? (
            <span className="grid size-6 shrink-0 animate-pop place-items-center rounded-full bg-ink text-ivory">
              <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
            </span>
          ) : (
            <ArrowRight className="size-4 shrink-0 text-ink-soft max-[359px]:hidden" aria-hidden />
          )}
        </button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-10">
      {/* A printed card fills in everything: one line until it is wanted. */}
      {scanOpen ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => setScanOpen(false)}
            className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full border border-ink/15 bg-ivory hover:border-ink/40"
            aria-label={t('scanClose')}
          >
            <X className="size-4" />
          </button>
          <CardUpload onDone={onScanned} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setScanOpen(true)}
          className="press flex w-full items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-ink/20 p-3 text-left transition-colors hover:border-ink/45 hover:bg-ink/[0.02] sm:gap-4 sm:p-5"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-ink/15 sm:size-11">
            <ImagePlus className="size-4 sm:size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.95rem] leading-snug sm:text-base">{t('scanTitle')}</span>
            {/* Phones: one line, so the occasions start near the top. */}
            <span className="mt-0.5 block text-sm text-ink-soft max-sm:hidden">{t('scanBody')}</span>
          </span>
          <span className="shrink-0 text-sm underline underline-offset-4 max-sm:hidden">{t('scanCta')}</span>
        </button>
      )}

      <section aria-labelledby="occ-h">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-ink/10 pb-3 sm:mb-5 sm:items-end sm:pb-4">
          <h2 id="occ-h" className="text-lg sm:text-xl">
            {all ? t('allOccasions') : t('popular')}
          </h2>
          <label className="flex items-center gap-2 sm:gap-3">
            <span className="text-sm text-ink-soft">{t('cardLanguage')}</span>
            <Select value={d.language} className="h-10 min-w-[8rem] sm:min-w-[9rem]" onChange={(e) => d.setLanguage(e.target.value as LanguageCode)} lang={d.language}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} lang={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </Select>
          </label>
        </div>

        {all ? (
          <div className="flex flex-col gap-10">
            {/* Jump to a group: 55 occasions stay easy to scan. */}
            <nav aria-label={t('allOccasions')} className="-mb-4 flex flex-wrap gap-2">
              {OCCASION_GROUPS.map((g) => (
                <a key={g.id} href={`#grp-${g.id}`} className="inline-flex h-9 items-center rounded-full border border-ink/15 px-3.5 text-sm transition-colors hover:border-ink/40">
                  {t(`grp.${g.id}`)}
                </a>
              ))}
            </nav>
            {OCCASION_GROUPS.map((g) => {
              const items = EVENT_TYPES.filter((e) => e.group === g.id);
              if (!items.length) return null;
              return (
                <section key={g.id} id={`grp-${g.id}`} aria-labelledby={`grp-h-${g.id}`} className="scroll-mt-24">
                  <h3 id={`grp-h-${g.id}`} className="mb-4 font-mono text-xs uppercase tracking-wider text-ink-soft">
                    {t(`grp.${g.id}`)}
                  </h3>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{items.map((e) => tile(e.id))}</ul>
                </section>
              );
            })}
          </div>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{POPULAR.map(tile)}</ul>
            {/* The festivals of this month and next: greetings people want to send now. */}
            <h3 className="mb-4 mt-8 font-mono text-xs uppercase tracking-wider text-ink-soft">{t('comingUp')}</h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{coming.map(tile)}</ul>
            <button
              type="button"
              onClick={() => setAll(true)}
              className="press mt-4 flex h-12 w-full rounded-[var(--radius-control)] sm:mt-5 items-center justify-center gap-2 border border-ink/15 text-sm transition-colors hover:border-ink/40"
            >
              {t('moreOccasions', { n: EVENT_TYPES.length - POPULAR.length - coming.length })}
              <ChevronDown className="size-4" aria-hidden />
            </button>
          </>
        )}
      </section>
    </div>
  );
}
