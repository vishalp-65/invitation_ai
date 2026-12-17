'use client';

import { getEventType } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Clock, Eye, Mail, Plus, Search, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { LoadError } from '@/components/ui/load-error';
import { StatCard } from '@/components/ui/stats';
import { api } from '@/lib/api';
import { qk, useHydrated, useMe } from '@/lib/hooks';
import { EmptyState } from '@/features/dashboard/empty-state';
import { type EventSummary, isUpcoming } from '@/features/dashboard/event-summary';
import { InviteCard } from '@/features/dashboard/invite-card';
import { useOccasionName } from '@/features/dashboard/occasion-name';
import { Resources } from '@/features/dashboard/resources';
import { UpNext } from '@/features/dashboard/up-next';

type Filter = 'all' | 'upcoming' | 'live' | 'draft';

/**
 * Signed-in home. Built around what people come back for: when is the function, how many are
 * coming, and sending the link again. The nearest upcoming invitation gets its own panel.
 */
export default function DashboardPage() {
  const t = useTranslations('home');
  const tn = useTranslations('nav');
  const ti = useTranslations('insights');
  const occasion = useOccasionName();
  const hydrated = useHydrated();
  const { data: me } = useMe();
  const query = useQuery({
    queryKey: qk.events,
    queryFn: () => api<{ items: EventSummary[] }>('/events'),
    select: (d) => d.items,
  });
  const data = hydrated ? query.data : undefined;
  const isLoading = !hydrated || query.isLoading;
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');

  const counts = useMemo(() => {
    const all = data ?? [];
    return {
      all: all.length,
      upcoming: all.filter(isUpcoming).length,
      live: all.filter((e) => e.status === 'published').length,
      draft: all.filter((e) => e.status === 'draft').length,
      coming: all.reduce((n, e) => n + e.comingCount, 0),
      views: all.reduce((n, e) => n + e.viewCount, 0),
      // Past functions are left out: there is nobody left to remind.
      waiting: all.reduce((n, e) => n + (!e.firstStartsAt || isUpcoming(e) ? (e.replies?.waiting ?? 0) : 0), 0),
    };
  }, [data]);

  const next = useMemo(
    () =>
      (data ?? [])
        .filter(isUpcoming)
        .sort(
          (a, b) => new Date(a.firstStartsAt!).getTime() - new Date(b.firstStartsAt!).getTime(),
        )[0],
    [data],
  );
  // With nothing coming up, the most recently edited draft gets the panel instead ("pick up where
  // you left off"), so a half-made invitation is never buried in the grid.
  const focus = useMemo(
    () =>
      next ??
      (data ?? [])
        .filter((e) => e.status === 'draft' && !e.shared)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0],
    [data, next],
  );

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter(
      (e) =>
        (filter === 'all' ||
          (filter === 'upcoming' && isUpcoming(e)) ||
          (filter === 'live' && e.status === 'published') ||
          (filter === 'draft' && e.status === 'draft')) &&
        (!term ||
          e.title.toLowerCase().includes(term) ||
          getEventType(e.type).label.toLowerCase().includes(term) ||
          occasion(e.type).toLowerCase().includes(term)),
    );
  }, [data, filter, q, occasion]);

  const firstName = me?.name?.split(' ')[0];
  const hasAny = counts.all > 0;

  return (
    <div className="animate-fade-up">
      <header>
        <h1 className="page-title">{firstName ? t('hello', { name: firstName }) : t('title')}</h1>
        <p className="mt-2 text-ink-soft">
          {isLoading
            ? t('loading')
            : hasAny
              ? t('sub')
              : t('subEmpty')}
        </p>
      </header>

      {hasAny && (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard label={tn('invitations')} value={counts.all} hint={t('liveDraft', { live: counts.live, draft: counts.draft })} icon={<Mail />} />
          <StatCard tone="people" label={ti('coming')} value={counts.coming.toLocaleString('en-IN')} hint={t('comingHint')} icon={<Users />} />
          <StatCard tone="views" label={t('opened')} value={counts.views.toLocaleString('en-IN')} hint={t('openedHint')} icon={<Eye />} />
          <StatCard tone="waiting" label={t('toReply')} value={counts.waiting.toLocaleString('en-IN')} hint={t('toReplyHint')} icon={<Clock />} />
        </div>
      )}

      {focus && <UpNext e={focus} upcoming={focus === next} />}

      {hasAny && (
        <div className="mt-14 flex flex-col gap-4 border-b border-ink/10 sm:flex-row sm:items-end sm:justify-between">
          <div
            role="tablist"
            aria-label={t('title')}
            className="-mb-px flex gap-7 overflow-x-auto [scrollbar-width:none]"
          >
            {(
              [
                ['all', t('all')],
                ['upcoming', t('upcoming')],
                ['live', t('live')],
                ['draft', t('drafts')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={clsx(
                  'inline-flex h-12 shrink-0 items-center gap-2 border-b-2 text-sm transition-colors',
                  filter === id
                    ? 'border-primary font-medium text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink',
                )}
              >
                {label}
                <span
                  className={clsx(
                    'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs tabular-nums',
                    filter === id ? 'bg-primary text-on-primary' : 'bg-ink/[0.06] text-ink-soft',
                  )}
                >
                  {counts[id]}
                </span>
              </button>
            ))}
          </div>
          {counts.all > 3 && (
            <label className="relative mb-3 block sm:w-72">
              <span className="sr-only">{t('search')}</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
                aria-hidden
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('search')}
                className="h-11 w-full rounded-[var(--radius-field)] border border-ink/15 bg-surface pl-9 pr-3 text-sm text-ink transition-colors placeholder:text-ink-soft hover:border-ink/30 focus:border-primary focus:outline-none"
              />
            </label>
          )}
        </div>
      )}

      {isLoading && (
        <ul
          className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
          aria-busy
          aria-label={t('loading')}
        >
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
              <div className="skeleton aspect-[9/16] rounded-none" />
              <div className="flex flex-col gap-2 p-4">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isLoading && !data && <LoadError className="mt-8" onRetry={query.refetch} />}

      {data && !hasAny && <EmptyState />}

      {hasAny && shown.length === 0 && (
        <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-ink/15 px-6 py-16 text-center">
          <p className="text-2xl">{t('noMatch')}</p>
          <p className="mt-1 text-sm text-ink-soft">{t('noMatchHint')}</p>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setFilter('all');
            }}
            className="mt-4 text-sm font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink"
          >
            {t('showAll')}
          </button>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
          {shown.map((e) => (
            <InviteCard key={e.id} e={e} />
          ))}
          {filter === 'all' && !q && (
            <li>
              <Link
                href="/create"
                className="group flex h-full min-h-48 flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] border border-dashed border-primary/40 p-6 text-center text-primary transition-colors hover:border-primary hover:bg-primary/5"
              >
                <span className="grid size-12 place-items-center rounded-full bg-ink/[0.07] transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:rotate-90">
                  <Plus className="size-5" aria-hidden />
                </span>
                <span className="text-sm">{tn('newInvite')}</span>
              </Link>
            </li>
          )}
        </ul>
      )}

      {hasAny && <Resources />}
    </div>
  );
}
