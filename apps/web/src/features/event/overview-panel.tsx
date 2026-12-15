'use client';

import { getLanguage, INSIGHT_DAYS, type EventDto, type EventInsightsDto, type InsightDays } from '@cardai/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowRight, CopyPlus, Eye, Gift, HeartHandshake, Printer, TrendingDown, TrendingUp, UserPlus, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { TrendChart } from '@/components/ui/charts';
import { LoadError } from '@/components/ui/load-error';
import { IconChip, Legend, ProgressBar, REPLY_COLORS, RingChart, SegmentBar, statLabel, type Segment } from '@/components/ui/stats';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { Panel, StatusPill } from './panel-ui';

export type OverviewTarget = 'share' | 'guests' | 'replies' | 'gifts' | 'family' | 'print';

const num = (n: number) => n.toLocaleString('en-IN');
/** The two halves of a split: the brand colour and a lighter step of it. */
const SPLIT = ['var(--color-primary)', 'color-mix(in oklab, var(--color-primary) 38%, var(--color-surface))'] as const;

/**
 * The first thing a host sees for an invitation, in the order they ask: is it being opened, how
 * far along is the guest list, who is coming, who opened it last. Every figure is a real count.
 */
export function OverviewPanel({ event, onOpen, report }: { event: EventDto; onOpen: (to: OverviewTarget) => void; report?: ReactNode }) {
  const t = useTranslations('insights');
  const [days, setDays] = useState<InsightDays>(30);
  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: qk.insights(event.id, days),
    queryFn: () => api<EventInsightsDto>(`/events/${event.id}/insights?days=${days}`),
    // Changing the period keeps the old numbers up until the new ones arrive.
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const live = event.status === 'published';

  return (
    <div className="flex flex-col gap-6">
      {!live && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] bg-primary/10 p-4 sm:p-5">
          <div className="min-w-0">
            <p className="font-medium">{t('draftTitle')}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{t('draftBody')}</p>
          </div>
          <Button size="sm" onClick={() => onOpen('share')}>
            {t('toShare')}
          </Button>
        </div>
      )}
      {!data && isError ? (
        <LoadError onRetry={refetch} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <Visits data={data} days={days} onDays={setDays} busy={isPlaceholderData} report={report} />
          <div className="grid items-stretch gap-6 md:grid-cols-2">
            <GuestProgress data={data} onOpen={onOpen} />
            <Replies event={event} data={data} onOpen={onOpen} />
          </div>
          <RecentOpens event={event} data={data} />
        </>
      )}
      <MoreTools event={event} onOpen={onOpen} />
    </div>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="skeleton h-[26rem] rounded-[var(--radius-card)]" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="skeleton h-56 rounded-[var(--radius-card)]" />
        <div className="skeleton h-56 rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}

/** Opens and people reached. The two figures are the switch for the one chart under them. */
function Visits({ data, days, onDays, busy, report }: { data: EventInsightsDto; days: InsightDays; onDays: (d: InsightDays) => void; busy: boolean; report?: ReactNode }) {
  const t = useTranslations('insights');
  const locale = getLanguage(useLocale()).locale;
  const [metric, setMetric] = useState<'opens' | 'people'>('opens');
  const { period, previous, allTime, series } = data;
  const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const split = (a: number, la: string, lb: string): Segment[] => [
    { key: 'a', label: la, value: a, color: SPLIT[0] },
    { key: 'b', label: lb, value: Math.max(0, period.opens - a), color: SPLIT[1] },
  ];
  const splits = [
    { title: t('link'), segments: split(period.personalOpens, t('personal'), t('shared')) },
    { title: t('device'), segments: split(period.phoneOpens, t('phone'), t('computer')) },
  ];
  const points = series.map((d) => ({ day: d.day, value: d[metric] }));
  const label = t('chart', { name: t(metric) });

  return (
    <Panel
      title={t('visits')}
      description={t('help')}
      bodyClassName="!p-0"
      actions={
        <div className="flex rounded-full border border-ink/15 p-0.5" role="radiogroup" aria-label={t('period')}>
          {INSIGHT_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={days === d}
              onClick={() => onDays(d)}
              className="hit h-8 whitespace-nowrap rounded-full px-3 text-[0.8125rem] text-ink-soft transition-colors hover:text-ink aria-checked:bg-primary aria-checked:text-on-primary"
            >
              {t('days', { n: d })}
            </button>
          ))}
        </div>
      }
    >
      <div className={clsx('transition-opacity', busy && 'opacity-60')} aria-busy={busy}>
        <div className="grid grid-cols-2 divide-x divide-ink/10 border-b border-ink/10 rtl:divide-x-reverse" role="radiogroup" aria-label={t('visits')}>
          {(
            [
              ['opens', Eye, 'views'],
              ['people', Users, 'people'],
            ] as const
          ).map(([key, Icon, tone]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={metric === key}
              onClick={() => setMetric(key)}
              className="group relative flex min-w-0 flex-col gap-1.5 px-5 py-4 text-start transition-colors hover:bg-ink/[0.025] sm:px-6"
            >
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-transparent group-aria-checked:bg-primary" aria-hidden />
              <span className="flex min-h-9 items-center justify-between gap-2">
                <span className={clsx(statLabel, 'leading-snug group-aria-checked:text-ink')}>{t(key)}</span>
                <IconChip tone={tone} className="max-sm:hidden">
                  <Icon />
                </IconChip>
              </span>
              <span className="font-display text-[1.75rem] font-medium leading-none sm:text-[2rem]">{num(period[key])}</span>
              <Change now={period[key]} before={previous?.[key]} days={data.days} />
              <span className="text-[0.8125rem] text-ink-soft">{t('total', { n: num(allTime[key]) })}</span>
            </button>
          ))}
        </div>

        <div className="px-5 pb-5 pt-5 sm:px-6">
          {period[metric] > 0 ? (
            <>
              <h3 className="mb-3 text-sm font-medium">{label}</h3>
              <TrendChart kind={series.length > 31 ? 'area' : 'bar'} data={points} label={t(metric)} ariaLabel={label} format={num} formatDay={day} />
            </>
          ) : (
            <div className="grid min-h-44 place-content-center gap-1 text-center">
              <p className="text-sm font-medium">{t('empty', { n: data.days })}</p>
              <p className="text-sm text-ink-soft">{t('emptyHelp')}</p>
            </div>
          )}
        </div>

        {period.opens > 0 && (
          <div className="grid gap-x-10 gap-y-5 border-t border-ink/10 px-5 py-5 sm:grid-cols-2 sm:px-6">
            {splits.map((s) => (
              <div key={s.title}>
                <h3 className="text-sm font-medium">{s.title}</h3>
                <SegmentBar segments={s.segments} className="mt-3" />
                <Legend segments={s.segments} className="mt-2.5" />
              </div>
            ))}
          </div>
        )}
        {report && <div className="border-t border-ink/10 px-5 py-3 text-sm text-ink-soft sm:px-6">{report}</div>}
      </div>
    </Panel>
  );
}

/** Against the same number of days before. Nothing when there is nothing fair to compare with. */
function Change({ now, before, days }: { now: number; before: number | undefined; days: number }) {
  const t = useTranslations('insights');
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  if (!pct) return null;
  const Icon = pct > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="flex items-start gap-1.5 text-[0.8125rem] leading-snug text-ink-soft">
      <Icon className={clsx('mt-0.5 size-3.5 shrink-0', pct > 0 && 'text-reply-yes')} aria-hidden />
      {t(pct > 0 ? 'up' : 'down', { pct: num(Math.abs(pct)), n: days })}
    </span>
  );
}

function FooterLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="hit inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children}
      <ArrowRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
    </button>
  );
}

/** Invited, sent, opened, replied: each as a share of the guest list. */
function GuestProgress({ data, onOpen }: { data: EventInsightsDto; onOpen: (to: OverviewTarget) => void }) {
  const t = useTranslations('insights');
  const tr = useTranslations('replies');
  const { invited, sent, opened, replied } = data.guests;
  return (
    <Panel
      title={t('guestList')}
      className="flex flex-col"
      bodyClassName="flex-1"
      footer={<FooterLink onClick={() => onOpen('guests')}>{invited ? t('seeGuests') : t('addGuests')}</FooterLink>}
    >
      {invited ? (
        <ul className="flex flex-col gap-4">
          {(
            [
              [tr('invited'), invited],
              [t('sent'), sent],
              [tr('opened'), opened],
              [tr('replied'), replied],
            ] as const
          ).map(([label, value], i) => (
            <li key={label}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{label}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium">{num(value)}</span>
                  {i > 0 && <span className="ms-2 inline-block min-w-9 text-end text-ink-soft">{Math.round((value / invited) * 100)}%</span>}
                </span>
              </div>
              <ProgressBar value={value} max={invited} label={label} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 py-6 text-center">
          <IconChip tone="people">
            <UserPlus />
          </IconChip>
          <p className="max-w-64 text-sm text-ink-soft">{t('noGuests')}</p>
        </div>
      )}
    </Panel>
  );
}

function Replies({ event, data, onOpen }: { event: EventDto; data: EventInsightsDto; onOpen: (to: OverviewTarget) => void }) {
  const t = useTranslations('insights');
  const tr = useTranslations('replies');
  const { yes, maybe, no, headcount } = data.replies;
  const answered = yes + maybe + no;
  const waiting = Math.max(0, data.guests.invited - data.guests.replied);
  const segments: Segment[] = [
    { key: 'yes', label: tr('yes'), value: yes, color: REPLY_COLORS.yes },
    { key: 'maybe', label: tr('maybe'), value: maybe, color: REPLY_COLORS.maybe },
    { key: 'no', label: tr('no'), value: no, color: REPLY_COLORS.no },
    { key: 'waiting', label: t('waiting'), value: waiting, color: REPLY_COLORS.waiting },
  ];
  const locked = !event.features.includes('rsvp') && !answered;
  return (
    <Panel
      title={tr('title')}
      className="flex flex-col"
      bodyClassName="flex flex-1 flex-col justify-between gap-5"
      footer={<FooterLink onClick={() => onOpen('replies')}>{locked ? tr('lockCta') : t('seeReplies')}</FooterLink>}
    >
      {locked ? (
        <div>
          <p className="font-medium">{tr('lockTitle')}</p>
          <p className="mt-1 text-sm text-ink-soft">{tr('lockBody')}</p>
        </div>
      ) : (
        <div className="flex items-center gap-5">
          <RingChart segments={segments} label={`${num(answered)} ${tr('replied')}`} value={num(answered)} caption={tr('replied')} />
          <Legend segments={segments} layout="column" className="min-w-0 flex-1" />
        </div>
      )}
      <dl className="grid grid-cols-2 gap-2">
        {(
          [
            [t('coming'), headcount, 'bg-reply-yes/12'],
            [t('wishes'), data.wishes, 'bg-primary/10'],
          ] as const
        ).map(([label, value, tint]) => (
          <div key={label} className={clsx('rounded-[var(--radius-control)] px-4 py-3', tint)}>
            <dt className={statLabel}>{label}</dt>
            <dd className="mt-1 font-display text-2xl font-medium leading-none">{num(value)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

function RecentOpens({ event, data }: { event: EventDto; data: EventInsightsDto }) {
  const t = useTranslations('insights');
  const tr = useTranslations('replies');
  const rtf = new Intl.RelativeTimeFormat(getLanguage(useLocale()).locale, { numeric: 'auto' });
  const ago = (iso: string) => {
    const ms = Math.min(0, new Date(iso).getTime() - Date.now());
    const [unit, size] = UNITS.find(([, s]) => -ms >= s) ?? UNITS[2];
    return rtf.format(Math.trunc(ms / size), unit);
  };
  return (
    <Panel title={t('recent')} bodyClassName={data.recent.length ? '!p-0' : undefined}>
      {data.recent.length ? (
        <ul className="divide-y divide-ink/10">
          {data.recent.map((g) => (
            <li key={g.id} className="flex items-center gap-3.5 px-5 py-3 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-info/12 text-sm font-medium text-info" aria-hidden>
                {[...g.name.trim()][0]?.toLocaleUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium" lang={event.language}>
                  {g.name}
                </span>
                <span className="block text-[0.8125rem] text-ink-soft">
                  {ago(g.at)} · {g.opens > 1 ? t('openedTimes', { n: num(g.opens) }) : t('openedOnce')}
                </span>
              </span>
              <StatusPill tone={g.reply ?? 'muted'}>{g.reply ? tr(g.reply) : t('waiting')}</StatusPill>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">{t('recentEmpty')}</p>
      )}
    </Panel>
  );
}

/** Everything used now and then, in one place instead of a row of header buttons. */
function MoreTools({ event, onOpen }: { event: EventDto; onOpen: (to: OverviewTarget) => void }) {
  const t = useTranslations('insights');
  const te = useTranslations('event');
  const canEdit = event.access === 'owner' || event.access === 'editor';
  const tile =
    'press flex h-full w-full items-center gap-3 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 text-start text-sm font-medium transition-colors hover:border-primary/40';
  const tools: Array<[OverviewTarget, LucideIcon, string]> = [
    ['family', HeartHandshake, te('familyButton')],
    ['gifts', Gift, te('tabs.gifts')],
  ];
  if (canEdit) tools.push(['print', Printer, te('tabs.print')]);
  return (
    <section aria-labelledby="more-h">
      <h2 id="more-h" className="text-base font-medium">
        {t('more')}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {tools.map(([id, Icon, label]) => (
          <li key={id}>
            <button type="button" onClick={() => onOpen(id)} className={tile}>
              <IconChip>
                <Icon />
              </IconChip>
              {label}
            </button>
          </li>
        ))}
        {/* The next function or occasion (reception, mundan): same names, family and venues, occasion asked again. */}
        {event.access === 'owner' && (
          <li>
            <Link href={`/create?from=${event.id}`} className={tile}>
              <IconChip>
                <CopyPlus />
              </IconChip>
              {te('reuseDetails')}
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
