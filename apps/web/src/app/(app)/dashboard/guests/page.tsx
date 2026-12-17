'use client';

import { getEventType } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Users } from 'lucide-react';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { Legend, REPLY_COLORS, SegmentBar } from '@/components/ui/stats';
import type { EventSummary } from '@/features/dashboard/event-summary';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';

/** Guests and replies across every invitation; each row opens that invitation's guest list. */
export default function GuestsPage() {
  // The dashboard's own list already carries these numbers: one request however many invitations.
  const { data: events, isLoading, refetch } = useQuery({
    queryKey: qk.events,
    queryFn: () => api<{ items: EventSummary[] }>('/events'),
    select: (d) => d.items,
  });

  return (
    <div className="animate-fade-up">
      <span className="kicker mb-5">Replies</span>
      <h1 className="page-title">Guests & RSVPs</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">Who you invited, who opened the invite and who replied, for each invitation.</p>

      {isLoading && (
        <div className="mt-8 flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-[4.5rem]" />
          ))}
        </div>
      )}

      {!isLoading && !events && <LoadError className="mt-8" onRetry={refetch} />}

      {events && events.length === 0 && (
        <div className="mt-8 flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink/20 px-6 py-14 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-ink/[0.07] text-primary">
            <Users className="size-5" strokeWidth={1.6} aria-hidden />
          </span>
          <p className="mt-4 text-lg">No guests yet</p>
          <p className="mt-1 max-w-sm text-sm text-ink-soft">Make an invitation first, then add guests to send each of them a personal link.</p>
          <ButtonLink href="/create" className="press mt-5">
            New invitation
          </ButtonLink>
        </div>
      )}

      {events && events.length > 0 && (
        <ul className="mt-8 divide-y divide-ink/10 overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
          {events.map((e) => (
            <EventRow key={e.id} event={e} />
          ))}
        </ul>
      )}
    </div>
  );
}

const num = (v: number) => v.toLocaleString('en-IN');

/** One invitation: who it went to on the left, how they answered on the right. */
function EventRow({ event: e }: { event: EventSummary }) {
  const segments = e.replies && [
    { key: 'yes', label: 'Coming', value: e.replies.yes, color: REPLY_COLORS.yes },
    { key: 'maybe', label: 'Maybe', value: e.replies.maybe, color: REPLY_COLORS.maybe },
    { key: 'no', label: 'Not coming', value: e.replies.no, color: REPLY_COLORS.no },
    { key: 'waiting', label: 'No reply', value: e.replies.waiting, color: REPLY_COLORS.waiting },
  ];
  const answered = segments?.some((s) => s.value > 0);
  return (
    <li className="group relative grid gap-4 px-5 py-5 transition-colors hover:bg-ink/[0.025] md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-center md:gap-8 sm:px-6">
      <div className="min-w-0">
        {/* The link covers the whole row. */}
        <Link
          href={`/dashboard/events/${e.id}?tab=${answered ? 'rsvp' : 'guests'}`}
          className="font-medium underline-offset-4 after:absolute after:inset-0 group-hover:underline"
          lang={e.language}
        >
          {e.title}
        </Link>
        <p className="mt-1 text-[0.8125rem] text-ink-soft">
          {getEventType(e.type).label.split(' / ')[0]}
          {e.guestCount > 0 && ` · ${num(e.guestCount)} invited`}
          {e.guestCount > 0 && e.openedCount !== undefined && ` · ${num(e.openedCount)} opened`}
        </p>
      </div>
      {segments && answered ? (
        <div className="min-w-0">
          <SegmentBar segments={segments} />
          <Legend segments={segments} className="mt-2.5" />
        </div>
      ) : (
        <p className="text-[0.8125rem] text-ink-soft">{e.guestCount > 0 ? 'Replies show here as guests answer.' : 'No guests added yet.'}</p>
      )}
      <ChevronRight className="size-4 text-ink-soft transition-transform group-hover:translate-x-0.5 max-md:hidden rtl:rotate-180" aria-hidden />
    </li>
  );
}
