'use client';

import { clsx } from 'clsx';
import { ArrowRight, CalendarDays, Check, ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { Legend, ProgressBar, REPLY_COLORS, RingChart, statLabel } from '@/components/ui/stats';
import { type EventSummary, daysUntil, longDate, whatsappShare } from './event-summary';
import { useOccasionName } from './occasion-name';
import { type Output, OutputSwitch, Thumb } from './thumb';

type HomeText = ReturnType<typeof useTranslations<'home'>>;

// ---------------------------------------------------------------- Up next

interface Step {
  done: boolean;
  label: string;
  hint: string;
  cta: string;
  href: string;
  external?: boolean;
}

/**
 * What is left before the function, in the order people do it. "Shared" means sent at least once
 * (the invitation has been opened); co-hosts never see steps only the owner can do.
 */
function stepsFor(e: EventSummary, t: HomeText, addGuests: string): Step[] {
  const base = `/dashboard/events/${e.id}`;
  const live = e.status === 'published';
  const steps: Array<Step & { ownerOnly?: boolean }> = [
    { done: true, label: t('saved'), hint: t('savedHint'), cta: t('savedCta'), href: `${base}?tab=edit`, ownerOnly: true },
    {
      done: (e.familyReplies ?? 0) > 0 || e.viewCount > 0,
      label: t('family'),
      hint: t('familyHint'),
      cta: t('familyCta'),
      href: `${base}?tab=share#family-review`,
      ownerOnly: true,
    },
    { done: live, label: t('publish'), hint: t('publishHint'), cta: t('publishCta'), href: `${base}?tab=share` },
    { done: e.guestCount > 0, label: t('guests'), hint: t('guestsHint'), cta: addGuests, href: `${base}?tab=guests` },
    {
      done: e.viewCount > 0,
      label: t('send'),
      hint: t('sendHint'),
      cta: t('share'),
      href: live ? whatsappShare(e) : `${base}?tab=share`,
      external: live,
    },
    { done: e.paid, label: t('hd'), hint: t('hdHint'), cta: t('hdCta'), href: `${base}?tab=upgrade`, ownerOnly: true },
  ];
  return steps.filter((s) => !(e.shared && s.ownerOnly));
}

/**
 * The invitation that matters now. Phones read title, checklist, replies; wider screens put the
 * replies under the title and the checklist beside (or below) both.
 */
export function UpNext({ e, upcoming }: { e: EventSummary; upcoming: boolean }) {
  const t = useTranslations('home');
  const ti = useTranslations('insights');
  const locale = useLocale();
  const occasion = useOccasionName();
  const [output, setOutput] = useState<Output>('card');
  const d = upcoming ? daysUntil(e.firstStartsAt!, e.timezone) : null;
  const steps = stepsFor(e, t, ti('addGuests'));
  const doneCount = steps.filter((s) => s.done).length;
  const nextIdx = steps.findIndex((s) => !s.done);
  const next = steps[nextIdx];
  return (
    <section
      aria-label={upcoming ? t('upNext') : t('resume')}
      className="mt-6 grid overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface md:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_minmax(0,22rem)] xl:grid-rows-[auto_1fr]"
    >
      <div className="hidden flex-col justify-center border-r border-ink/10 bg-ink/[0.03] p-4 md:row-span-2 md:flex">
        <Thumb e={e} output={output} className="rounded-t-[var(--radius-control)]" />
        <OutputSwitch value={output} onChange={setOutput} title={e.title} className="overflow-clip rounded-b-[var(--radius-control)] border border-t-0 border-ink/10 bg-surface" />
      </div>
      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6 md:pb-0">
        <div className="flex items-start justify-between gap-4 sm:gap-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[0.8125rem] font-medium text-rani">
              <span className={clsx('size-1.5 rounded-full bg-rani', upcoming && 'animate-pulse')} aria-hidden />
              {upcoming ? t('upNext') : t('resume')}
            </p>
            <h2 className="mt-2 line-clamp-2 text-xl leading-tight sm:text-2xl" lang={e.language}>
              {e.title}
            </h2>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              {e.firstStartsAt ? longDate(e.firstStartsAt, locale, e.timezone) : t('noDate')}, {occasion(e.type)}
            </p>
          </div>
          {d !== null && (
            <div className="shrink-0 rounded-[var(--radius-card)] bg-primary px-4 py-3 text-center text-on-primary">
              <p className={clsx('font-display font-medium leading-none', d === 0 ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl')}>
                {d === 0 ? t('today') : d}
              </p>
              {d > 0 && (
                <p className="mt-1.5 text-[0.8125rem]">
                  {t('daysToGo', { n: d })}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link
            href={`/dashboard/events/${e.id}`}
            className="press col-span-2 inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            {upcoming ? t('manage') : t('continue')}
          </Link>
          {e.status === 'published' && (
            <>
              <a
                href={whatsappShare(e)}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 px-4 text-sm hover:border-ink/40 hover:bg-ink/[0.04] sm:px-5"
              >
                <WhatsAppIcon className="size-4 shrink-0 text-whatsapp" />
                <span className="sm:hidden">{t('share')}</span>
                <span className="max-sm:hidden">{t('shareWa')}</span>
              </a>
              <a
                href={`/i/${e.slug}`}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 px-4 text-sm text-ink-soft hover:border-ink/40 hover:text-ink sm:border-transparent"
              >
                <ExternalLink className="size-4 shrink-0" aria-hidden />
                {t('openSite')}
              </a>
            </>
          )}
        </div>
      </div>

      {/* Getting ready: a short checklist so nobody has to guess what to do next. */}
      <div className="border-t border-ink/10 p-5 sm:p-6 md:order-last md:col-span-2 xl:order-none xl:col-span-1 xl:row-span-2 xl:border-l xl:border-t-0">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-sm font-medium">{t('ready')}</h3>
          <p className="text-[0.8125rem] tabular-nums text-ink-soft">
            {t('progress', { done: doneCount, total: steps.length })}
          </p>
        </div>
        <ProgressBar className="mt-3" value={doneCount} max={steps.length} label={t('ready')} />
        {next && (
          <div className="mt-4 rounded-[var(--radius-control)] bg-rani/[0.08] p-4">
            <p className="text-[0.8125rem] font-medium text-rani">{t('nextStep')}</p>
            <p className="mt-1 text-sm font-medium">{next.label}</p>
            <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-ink-soft">{next.hint}</p>
            {next.external ? (
              <a
                href={next.href}
                target="_blank"
                rel="noopener"
                className="press mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-4 text-[0.8125rem] font-medium hover:border-primary"
              >
                <WhatsAppIcon className="size-4 shrink-0 text-whatsapp" />
                {next.cta}
              </a>
            ) : (
              <Link
                href={next.href}
                className="press mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-4 text-[0.8125rem] font-medium hover:border-primary"
              >
                {next.cta}
                <ArrowRight className="size-3.5 shrink-0 rtl:-scale-x-100" aria-hidden />
              </Link>
            )}
          </div>
        )}
        <ol className="mt-4 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-1">
          {steps.map((s, k) => (
            <li key={s.label} className="flex items-start gap-3 py-1.5">
              <span
                aria-hidden
                className={clsx(
                  'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border',
                  s.done ? 'border-reply-yes bg-reply-yes text-white dark:text-black' : k === nextIdx ? 'border-2 border-primary' : 'border-ink/20',
                )}
              >
                {s.done && <Check className="size-3" />}
              </span>
              <p className={clsx('text-sm', s.done ? 'text-ink-soft' : k === nextIdx ? 'font-medium text-ink' : 'text-ink')}>
                <span className="sr-only">{s.done ? t('past') : t('todo')}: </span>
                {s.label}
              </p>
            </li>
          ))}
        </ol>
        {!next && (
          <p className="mt-3 text-sm text-ink-soft">{t('allSet')}</p>
        )}
      </div>

      <RepliesPanel e={e} />
    </section>
  );
}

/** Who has answered, how many people that is, and how often the link was opened. */
function RepliesPanel({ e }: { e: EventSummary }) {
  const t = useTranslations('home');
  const ti = useTranslations('insights');
  const tr = useTranslations('replies');
  const answers = [['yes', tr('coming')], ['maybe', tr('maybeN')], ['no', tr('notComing')], ['waiting', t('toReply')]] as const;
  const r = e.replies;
  const answered = r ? r.yes + r.maybe + r.no : 0;
  const total = r ? answered + r.waiting : 0;
  const segments = r ? answers.map(([key, label]) => ({ key, label, value: r[key], color: REPLY_COLORS[key] })) : [];
  const percent = total ? Math.floor((answered / total) * 100) : 0;
  return (
    <div className="min-w-0 border-t border-ink/10 p-5 sm:p-6 md:border-t-0">
      {/* Sized by the panel, not the screen: the tiles move under the ring when the column is narrow. */}
      <div className="@container">
        <div className="grid gap-2 @md:grid-cols-[minmax(0,1fr)_minmax(0,10rem)]">
          <div className="flex min-w-0 items-center gap-5 rounded-[var(--radius-control)] border border-ink/10 p-4">
            {total > 0 ? (
              <>
                <RingChart
                  segments={segments}
                  label={t('repliedOf', { done: answered, total })}
                  value={`${answered > 0 && percent === 0 ? '<1' : percent}%`}
                  caption={t('replied')}
                />
                <Legend segments={segments} layout="column" className="min-w-0 flex-1" />
              </>
            ) : (
              <div className="text-sm">
                <p className="font-medium">
                  {e.guestCount > 0 ? t('onList', { n: e.guestCount.toLocaleString('en-IN') }) : t('noReplies')}
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {t('answersHere')}{' '}
                  {e.guestCount === 0 && (
                    <Link
                      href={`/dashboard/events/${e.id}?tab=guests`}
                      className="text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                    >
                      {ti('addGuests')}
                    </Link>
                  )}
                </p>
              </div>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-2 @md:grid-cols-1">
            <Stat label={ti('coming')} value={e.comingCount} className="bg-reply-yes/12" />
            <Stat label={t('opened')} value={e.viewCount} className="bg-info/10" />
          </dl>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={clsx('flex min-w-0 flex-col justify-center rounded-[var(--radius-control)] px-4 py-3', className)}>
      <dt className={statLabel}>{label}</dt>
      <dd className="mt-1 font-display text-2xl font-medium leading-none">{value.toLocaleString('en-IN')}</dd>
    </div>
  );
}
