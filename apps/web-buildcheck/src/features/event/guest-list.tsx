'use client';

import type { GuestDto } from '@cardai/shared';
import { clsx } from 'clsx';
import { BedDouble, Copy, Search, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { observe } from '@/lib/observe';
import { useMediaQuery } from '@/lib/use-media-query';
import { StatusPill, tableHead, type Tone } from './panel-ui';

/** The `guests` translator (passed into the plain helpers below). */
type T = ReturnType<typeof useTranslations<'guests'>>;

function ago(t: T, iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 60) return t('minAgo', { n: Math.max(1, m) });
  if (m < 48 * 60) return t('hAgo', { n: Math.round(m / 60) });
  return t('dAgo', { n: Math.round(m / 1440) });
}

const NUDGES = ['unopened', 'rsvp', 'dayBefore', 'thanks', 'saveTheDate'];

/** One short line of what happened with this guest: opens, last open, follow-ups. */
function detail(t: T, g: GuestDto) {
  const parts: string[] = [];
  if (g.viewCount && g.lastViewedAt)
    parts.push(t('openedLast', { n: g.viewCount, ago: ago(t, g.lastViewedAt) }));
  for (const n of g.nudges) if (NUDGES.includes(n)) parts.push(t(`n_${n}`));
  if (g.checkedInAt)
    parts.push(g.checkedInPax ? t('arrivedN', { n: g.checkedInPax }) : t('arrived'));
  return parts.join(' · ');
}

/** `tr` is the `replies` translator: a guest's answer reads the same here as on the replies view. */
function status(
  t: T,
  tr: ReturnType<typeof useTranslations<'replies'>>,
  g: GuestDto,
  functions: number,
): [string, Tone] {
  const replies = Object.values(g.rsvp);
  const yes = replies.filter((r) => r.status === 'yes').length;
  if (g.checkedInAt) return [t('s_arrived'), 'leaf'];
  if (yes) return [functions > 1 ? t('s_coming', { n: yes }) : tr('yes'), 'yes'];
  if (replies.some((r) => r.status === 'maybe')) return [tr('maybe'), 'maybe'];
  if (replies.length) return [t('s_notComing'), 'no'];
  if (g.viewCount) return [t('s_opened', { n: g.viewCount }), 'views'];
  return g.invitedAt ? [t('s_sentNotOpened'), 'gold'] : [t('s_notSent'), 'muted'];
}

/** Guests drawn at first, and added each time the end of the list comes near (weddings have 1,000+). */
const ROWS_STEP = 100;

/**
 * The guests of the chosen filter: a table on wide screens, rows on phones (only the one in use is
 * drawn). Long lists grow as they are scrolled, so a wedding with 1,000 guests opens quickly.
 */
export function GuestList({
  guests,
  resetKey,
  searchable,
  functions,
  canManage,
  onSend,
  onCopy,
  onStay,
  onRemove,
}: {
  guests: GuestDto[];
  /** Changes when another filter is chosen: the list starts from the top again. */
  resetKey: string;
  searchable: boolean;
  functions: number;
  canManage: boolean;
  onSend: (g: GuestDto) => void;
  onCopy: (g: GuestDto) => void;
  onStay: (g: GuestDto) => void;
  onRemove: (g: GuestDto) => void;
}) {
  const t = useTranslations('guests');
  const tr = useTranslations('replies');
  const td = useTranslations('day');
  const wide = useMediaQuery('(min-width: 768px)');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(ROWS_STEP);
  const view = `${resetKey}|${q}`;
  const [lastView, setLastView] = useState(view);
  if (view !== lastView) {
    setLastView(view);
    setLimit(ROWS_STEP);
  }

  const found = useMemo(() => {
    const needle = searchable ? q.trim().toLowerCase() : '';
    if (!needle) return guests;
    const digits = needle.replace(/[\s-]/g, '');
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(needle) ||
        g.groupLabel?.toLowerCase().includes(needle) ||
        (digits && g.phone?.includes(digits)),
    );
  }, [guests, q, searchable]);
  const rows = found.slice(0, limit);
  const more = found.length > limit;

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || !end.current) return;
    return observe(
      end.current,
      (e) => e.isIntersecting && setLimit((n) => n + ROWS_STEP),
      0,
      '800px',
    );
  }, [more, limit]);

  return (
    <section className="overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
      {searchable && (
        <label className="flex items-center gap-2 border-b border-ink/10 px-4 focus-within:bg-ink/[0.025] md:px-6">
          <Search className="size-4 shrink-0 text-ink-soft" aria-hidden />
          <input
            type="search"
            className="h-12 min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none"
            placeholder={td('search')}
            aria-label={td('searchAria')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      )}
      {found.length === 0 && (
        <p className="px-6 py-10 text-center text-sm text-ink-soft">{t('nobodyInList')}</p>
      )}
      {found.length > 0 && !wide && (
        <ul className="divide-y divide-ink/10">
          {rows.map((g) => {
            const [label, tone] = status(t, tr, g, functions);
            return (
              <li key={g.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate">{g.name}</p>
                    <p className="truncate text-sm text-ink-soft">
                      {g.phone ?? t('noNumber')}
                      {g.groupLabel ? `, ${g.groupLabel}` : ''}
                    </p>
                    {detail(t, g) && (
                      <p className="truncate text-xs text-ink-soft">{detail(t, g)}</p>
                    )}
                  </div>
                  <StatusPill tone={tone}>{label}</StatusPill>
                </div>
                <div className={clsx('mt-3 flex gap-1.5', !canManage && 'hidden')}>
                  <Button size="sm" variant="line" className="flex-1" onClick={() => onSend(g)}>
                    <WhatsAppIcon className="size-4 text-whatsapp" />
                    {g.invitedAt && !g.viewCount ? t('remind') : t('send')}
                  </Button>
                  <Button
                    size="icon"
                    variant="quiet"
                    aria-label={t('copyFor', { name: g.name })}
                    onClick={() => onCopy(g)}
                  >
                    <Copy className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="quiet"
                    aria-label={t('stayFor', { name: g.name })}
                    onClick={() => onStay(g)}
                  >
                    <BedDouble className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="danger"
                    aria-label={t('removeName', { name: g.name })}
                    onClick={() => onRemove(g)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > 0 && wide && (
        <table className="w-full text-[0.9375rem]">
          <thead className={tableHead}>
            <tr>
              <th className="px-6 py-3 font-medium">{t('colGuest')}</th>
              <th className="px-3 py-3 font-medium">{t('colGroup')}</th>
              <th className="px-3 py-3 font-medium">{t('colStatus')}</th>
              <th className="px-6 py-3">
                <span className="sr-only">{t('colActions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {rows.map((g) => {
              const [label, tone] = status(t, tr, g, functions);
              return (
                <tr key={g.id} className="group transition-colors hover:bg-ink/[0.025]">
                  <td className="px-6 py-3">
                    <p>{g.name}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">{g.phone ?? t('noNumber')}</p>
                    {detail(t, g) && <p className="mt-0.5 text-xs text-ink-soft">{detail(t, g)}</p>}
                  </td>
                  <td className="px-3 py-3 text-sm text-ink-soft">{g.groupLabel ?? '—'}</td>
                  <td className="px-3 py-3">
                    <StatusPill tone={tone}>{label}</StatusPill>
                  </td>
                  <td className="px-6 py-3">
                    <div className={clsx('flex justify-end gap-1', !canManage && 'hidden')}>
                      <Button size="sm" variant="line" onClick={() => onSend(g)}>
                        <WhatsAppIcon className="size-4 text-whatsapp" />
                        {g.invitedAt && !g.viewCount ? t('remind') : t('send')}
                      </Button>
                      <Button
                        size="icon"
                        variant="quiet"
                        aria-label={t('copyFor', { name: g.name })}
                        data-tip={t('copyTip')}
                        onClick={() => onCopy(g)}
                      >
                        <Copy className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="quiet"
                        aria-label={t('stayFor', { name: g.name })}
                        data-tip={t('stayTip')}
                        onClick={() => onStay(g)}
                      >
                        <BedDouble className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="danger"
                        aria-label={t('removeName', { name: g.name })}
                        data-tip={t('removeTip')}
                        onClick={() => onRemove(g)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {more && <div ref={end} className="skeleton h-16 !rounded-none" aria-hidden />}
    </section>
  );
}
