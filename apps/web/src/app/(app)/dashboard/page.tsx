'use client';

import { BRAND, EVENT_TYPES, getEventType, LANGUAGES, SHOWCASE } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clapperboard,
  ExternalLink,
  Eye,
  Globe,
  ImageIcon,
  LifeBuoy,
  Link2,
  Loader2,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { useDeleteInvitation } from '@/features/event/use-delete-invitation';
import { api } from '@/lib/api';
import { qk, useHydrated, useMe } from '@/lib/hooks';
import { WHATSAPP_CHAT_URL } from '@/lib/whatsapp';

interface EventSummary {
  id: string;
  slug: string;
  title: string;
  type: string;
  status: 'draft' | 'published' | 'archived';
  templateId: string;
  language: string;
  viewCount: number;
  updatedAt: string;
  firstStartsAt: string | null;
  guestCount: number;
  comingCount: number;
  /** Replies from the family review link. */
  familyReplies?: number;
  /** A co-host's view of someone else's invitation (only the owner can delete). */
  shared: boolean;
  paid: boolean;
}

type Filter = 'all' | 'upcoming' | 'live' | 'draft';

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole days from today to the event (negative once it has passed). */
const daysUntil = (iso: string) =>
  Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / DAY);
const countdown = (iso: string) => {
  const d = daysUntil(iso);
  if (d < 0) return 'Done';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  return `In ${d} days`;
};
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const langName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;
const siteUrl = (slug: string) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/i/${slug}`;
const isUpcoming = (e: EventSummary) => !!e.firstStartsAt && daysUntil(e.firstStartsAt) >= 0;
const whatsappShare = (e: EventSummary) =>
  `https://wa.me/?text=${encodeURIComponent(`${e.title}\n${siteUrl(e.slug)}`)}`;

/**
 * Signed-in home. Built around what people come back for: when is the function, how many are
 * coming, and sending the link again. The nearest upcoming invitation gets its own panel.
 */
export default function DashboardPage() {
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
      guests: all.reduce((n, e) => n + e.guestCount, 0),
      views: all.reduce((n, e) => n + e.viewCount, 0),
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
          getEventType(e.type).label.toLowerCase().includes(term)),
    );
  }, [data, filter, q]);

  const firstName = me?.name?.split(' ')[0];
  const hasAny = counts.all > 0;

  return (
    <div className="animate-fade-up">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker mb-5">Invitations</span>
          <h1 className="page-title">{firstName ? `Namaste, ${firstName}` : 'Your invitations'}</h1>
          <p className="mt-2 text-ink-soft">
            {isLoading
              ? 'Loading your invitations…'
              : hasAny
                ? counts.coming > 0
                  ? `${counts.all} ${counts.all === 1 ? 'invitation' : 'invitations'}, ${counts.coming.toLocaleString('en-IN')} guests coming so far.`
                  : `${counts.all} ${counts.all === 1 ? 'invitation' : 'invitations'}, ${counts.live} live. Replies show up here as guests respond.`
                : 'Everything you make is saved here.'}
          </p>
        </div>
        {hasAny && (
          <ButtonLink href="/create" variant="solid" size="lg" className="press max-lg:hidden">
            <Plus className="size-4" aria-hidden />
            New invitation
          </ButtonLink>
        )}
      </header>

      {hasAny && (
        <dl className="mt-6 grid grid-cols-4 border-l border-t border-ink/10 sm:mt-8">
          {(
            [
              ['Invitations', counts.all, `${counts.live} live · ${counts.draft} draft`],
              ['Guests', counts.guests, 'across all invitations'],
              ['Coming', counts.coming, 'replied yes'],
              ['Views', counts.views, 'invitation opens'],
            ] as const
          ).map(([label, value, sub]) => (
            <div
              key={label}
              className="flex min-w-0 flex-col-reverse gap-1.5 border-b border-r border-ink/10 px-2.5 py-3 sm:gap-2 sm:px-5 sm:py-4"
            >
              <dt className="font-mono text-[0.6875rem] text-ink-soft max-sm:truncate">
                {label === 'Invitations' ? (
                  <span className="text-ink">
                    <span className="sm:hidden">Invites</span>
                    <span className="max-sm:hidden">Invitations</span>
                  </span>
                ) : (
                  <span className="text-ink">{label}</span>
                )}
                <span className="max-sm:hidden"> · {sub}</span>
              </dt>
              <dd className="truncate font-display text-xl tabular-nums leading-none sm:text-3xl">
                {value.toLocaleString('en-IN')}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {focus && <UpNext e={focus} upcoming={focus === next} />}

      {hasAny && (
        <div className="mt-14 flex flex-col gap-4 border-b border-ink/10 sm:flex-row sm:items-end sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter invitations"
            className="-mb-px flex gap-7 overflow-x-auto [scrollbar-width:none]"
          >
            {(
              [
                ['all', 'All'],
                ['upcoming', 'Upcoming'],
                ['live', 'Live'],
                ['draft', 'Drafts'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={clsx(
                  'inline-flex h-12 shrink-0 items-center gap-2 border-b text-sm transition-colors',
                  filter === id
                    ? 'border-ink text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink',
                )}
              >
                {label}
                <span
                  className={clsx(
                    'font-mono text-[0.6875rem] tabular-nums',
                    filter === id ? 'text-gold' : 'text-ink-soft/70',
                  )}
                >
                  {String(counts[id]).padStart(2, '0')}
                </span>
              </button>
            ))}
          </div>
          {counts.all > 3 && (
            <label className="relative mb-3 block sm:w-72">
              <span className="sr-only">Search invitations</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
                aria-hidden
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name or occasion"
                className="h-11 w-full border border-ink/15 bg-transparent pl-9 pr-3 text-sm text-ink transition-colors placeholder:text-ink-soft/70 hover:border-ink/30 focus:border-ink focus:outline-none"
              />
            </label>
          )}
        </div>
      )}

      {isLoading && (
        <ul
          className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
          aria-busy
          aria-label="Loading your invitations"
        >
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="overflow-clip border border-ink/10 bg-ink/[0.02]">
              <div className="skeleton aspect-[4/5] rounded-none" />
              <div className="flex flex-col gap-2 p-4">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {data && !hasAny && <EmptyState />}

      {hasAny && shown.length === 0 && (
        <div className="mt-8 border border-dashed border-ink/15 px-6 py-16 text-center">
          <p className="text-2xl">No invitations match</p>
          <p className="mt-1 text-sm text-ink-soft">Try another name, or show all invitations.</p>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setFilter('all');
            }}
            className="mt-4 text-sm font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink"
          >
            Show all
          </button>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
          {shown.map((e, i) => (
            <InviteCard key={e.id} e={e} eager={i < 4} />
          ))}
          {filter === 'all' && !q && (
            <li>
              <Link
                href="/create"
                className="group flex h-full min-h-48 flex-col items-center justify-center gap-4 border border-dashed border-ink/20 p-6 text-center text-ink-soft transition-colors hover:border-ink hover:bg-ink/[0.03] hover:text-ink"
              >
                <span className="grid size-12 place-items-center rounded-full border border-current transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:rotate-90">
                  <Plus className="size-5" aria-hidden />
                </span>
                <span className="font-mono text-xs">New invitation</span>
              </Link>
            </li>
          )}
        </ul>
      )}

      {hasAny && <Resources />}
    </div>
  );
}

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
function stepsFor(e: EventSummary): Step[] {
  const base = `/dashboard/events/${e.id}`;
  const live = e.status === 'published';
  const steps: Array<Step & { ownerOnly?: boolean }> = [
    { done: true, label: 'Design and details saved', hint: 'Change wording, dates or design any time.', cta: 'Edit', href: `${base}?tab=edit`, ownerOnly: true },
    {
      done: (e.familyReplies ?? 0) > 0 || e.viewCount > 0,
      label: 'Have family check it',
      hint: 'Send a preview to Papa or Mummy. They approve or suggest a change, no sign-in.',
      cta: 'Send for review',
      href: `${base}?tab=share#family-review`,
      ownerOnly: true,
    },
    { done: live, label: 'Publish your invitation link', hint: 'Makes your website live so guests can open it.', cta: 'Publish', href: `${base}?tab=share` },
    { done: e.guestCount > 0, label: 'Add your guest list', hint: 'Paste names or import contacts to send personal links.', cta: 'Add guests', href: `${base}?tab=guests` },
    {
      done: e.viewCount > 0,
      label: 'Send it to family',
      hint: 'Share the card and link in your WhatsApp groups.',
      cta: 'Share',
      href: live ? whatsappShare(e) : `${base}?tab=share`,
      external: live,
    },
    { done: e.paid, label: 'Get the HD card and video', hint: 'No watermark, plus a print-ready PDF.', cta: 'See options', href: `${base}?tab=upgrade`, ownerOnly: true },
  ];
  return steps.filter((s) => !(e.shared && s.ownerOnly));
}

function UpNext({ e, upcoming }: { e: EventSummary; upcoming: boolean }) {
  const type = getEventType(e.type);
  const d = upcoming ? daysUntil(e.firstStartsAt!) : null;
  const steps = stepsFor(e);
  const doneCount = steps.filter((s) => s.done).length;
  const nextIdx = steps.findIndex((s) => !s.done);
  const next = steps[nextIdx];
  return (
    <section
      aria-label={upcoming ? 'Up next' : 'Continue your invitation'}
      className="mt-6 grid overflow-clip border border-ink/10 bg-ink/[0.02] md:grid-cols-[200px_1fr] xl:grid-cols-[200px_minmax(0,1fr)_minmax(0,22rem)]"
    >
      <div className="relative hidden min-h-64 overflow-clip border-r border-ink/10 bg-ink/[0.04] md:block">
        {/* The card is portrait: fit it whole inside the panel (the img's width attr otherwise beats inset-x and it spills over). */}
        <Thumb e={e} sizes="200px" fit="contain" className="absolute inset-0 size-full p-4" />
      </div>
      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-wider text-gold">
              <span className={clsx('size-1.5 rounded-full bg-gold', upcoming && 'animate-pulse')} aria-hidden />
              {upcoming ? 'Up next' : 'Pick up where you left off'}
            </p>
            <h2 className="mt-2 truncate text-xl sm:text-2xl" lang={e.language}>
              {e.title}
            </h2>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
              <CalendarDays className="size-4" aria-hidden />
              {e.firstStartsAt ? longDate(e.firstStartsAt) : 'No date yet'}, {type.label.split(' / ')[0]}
            </p>
          </div>
          {d !== null && (
            <div>
              <p className="font-display text-4xl tabular-nums leading-none sm:text-5xl">
                {d === 0 ? 'Today' : d}
              </p>
              {d > 0 && (
                <p className="mt-2 font-mono text-xs text-ink-soft">
                  {d === 1 ? 'day to go' : 'days to go'}
                </p>
              )}
            </div>
          )}
        </div>

        <dl className="grid grid-cols-3 border-l border-t border-ink/10">
          <Stat label="Guests" value={e.guestCount} />
          <Stat label="Coming" value={e.comingCount} />
          <Stat label="Views" value={e.viewCount} />
        </dl>

        <div className="mt-auto grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link
            href={`/dashboard/events/${e.id}`}
            className="press col-span-2 inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            {upcoming ? 'Manage invitation' : 'Continue'}
          </Link>
          {e.status === 'published' && (
            <>
              <a
                href={whatsappShare(e)}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 px-4 text-sm hover:border-ink/40 hover:bg-ink/[0.04] sm:px-5"
              >
                <WhatsAppIcon className="size-4 text-whatsapp" />
                <span className="sm:hidden">Share</span>
                <span className="max-sm:hidden">Share on WhatsApp</span>
              </a>
              <a
                href={`/i/${e.slug}`}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 px-4 text-sm text-ink-soft hover:border-ink/40 hover:text-ink sm:border-transparent"
              >
                <ExternalLink className="size-4" aria-hidden />
                Open website
              </a>
            </>
          )}
        </div>
      </div>

      {/* Getting ready: a short checklist so nobody has to guess what to do next. */}
      <div className="border-t border-ink/10 p-5 sm:p-6 md:col-span-2 xl:col-span-1 xl:border-l xl:border-t-0">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-sm font-medium">Getting ready</h3>
          <p className="font-mono text-[0.6875rem] tabular-nums text-ink-soft">
            {doneCount} of {steps.length} done
          </p>
        </div>
        <div
          className="mt-3 h-1 overflow-clip bg-ink/10"
          role="progressbar"
          aria-label="Invitation progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
        >
          <div className="h-full bg-gold transition-[width] duration-700" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </div>
        <ol className="mt-4 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-1">
          {steps.map((s, k) => (
            <li key={s.label} className="flex items-start gap-3 py-1.5">
              <span
                aria-hidden
                className={clsx(
                  'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border',
                  s.done ? 'border-ink bg-ink text-ivory' : k === nextIdx ? 'border-gold border-2' : 'border-ink/20',
                )}
              >
                {s.done && <Check className="size-3" />}
              </span>
              <p className={clsx('text-sm', s.done ? 'text-ink-soft' : k === nextIdx ? 'font-medium text-ink' : 'text-ink')}>
                <span className="sr-only">{s.done ? 'Done: ' : 'To do: '}</span>
                {s.label}
              </p>
            </li>
          ))}
        </ol>
        {next && (
          <div className="mt-4 border-l-2 border-gold bg-ink/[0.03] py-3 pl-4 pr-3">
            <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-soft">Next step</p>
            <p className="mt-1 text-sm font-medium">{next.label}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{next.hint}</p>
            {next.external ? (
              <a
                href={next.href}
                target="_blank"
                rel="noopener"
                className="press mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/20 px-4 text-[0.8125rem] hover:border-ink/50 hover:bg-ink/[0.04]"
              >
                <WhatsAppIcon className="size-4 text-whatsapp" />
                {next.cta}
              </a>
            ) : (
              <Link
                href={next.href}
                className="press mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/20 px-4 text-[0.8125rem] hover:border-ink/50 hover:bg-ink/[0.04]"
              >
                {next.cta}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        )}
        {!next && (
          <p className="mt-3 text-sm text-ink-soft">All set. Replies will keep coming in here.</p>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-b border-r border-ink/10 px-4 py-3 sm:px-5 sm:py-4">
      <dt className="font-mono text-[0.6875rem] text-ink-soft">{label}</dt>
      <dd className="mt-1 font-display text-xl tabular-nums sm:text-2xl">
        {value.toLocaleString('en-IN')}
      </dd>
    </div>
  );
}

// ---------------------------------------------------------------- Card

function Thumb({
  e,
  sizes,
  className,
  eager,
  fit = 'cover',
}: {
  e: EventSummary;
  sizes: string;
  className?: string;
  eager?: boolean;
  fit?: 'cover' | 'contain';
}) {
  const [broken, setBroken] = useState(false);
  const builtIn = !e.templateId.startsWith('adm-');
  return builtIn && !broken ? (
    <Image
      src={`/showcase/${e.templateId}.jpg`}
      alt=""
      width={432}
      height={768}
      sizes={sizes}
      loading={eager ? 'eager' : undefined}
      onError={() => setBroken(true)}
      className={clsx(fit === 'contain' ? 'object-contain' : 'object-cover object-top', className)}
    />
  ) : (
    <div
      className={clsx('grid aspect-[9/16] place-items-center bg-mist text-4xl', className)}
      aria-hidden
    >
      {getEventType(e.type).emoji}
    </div>
  );
}

function InviteCard({ e, eager }: { e: EventSummary; eager: boolean }) {
  const type = getEventType(e.type);
  const live = e.status === 'published';
  const [copied, setCopied] = useState(false);
  const { remove, deleting } = useDeleteInvitation();
  const td = useTranslations('deleteInvite');
  const days = e.firstStartsAt ? daysUntil(e.firstStartsAt) : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(siteUrl(e.slug));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: the share button still works */
    }
  };

  return (
    <li
      aria-busy={deleting || undefined}
      className={clsx(
        'group relative flex flex-col overflow-clip border border-ink/10 bg-ink/[0.02] transition-[border-color,opacity] duration-300 hover:border-ink/40',
        deleting && 'pointer-events-none opacity-50',
      )}
    >
      <div className="relative aspect-[4/5] overflow-clip border-b border-ink/10 bg-ink/[0.04]">
        <Thumb
          e={e}
          sizes="(max-width: 640px) 50vw, 260px"
          eager={eager}
          className="size-full transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.03]"
        />
        <span
          className={clsx(
            'absolute left-2.5 top-2.5 inline-flex h-6 items-center gap-1.5 px-2 font-mono text-[0.625rem] uppercase tracking-wider backdrop-blur',
            live ? 'bg-black/70 text-white' : 'bg-ivory/85 text-ink-soft',
          )}
        >
          <span
            className={clsx('size-1.5 rounded-full', live ? 'bg-gold' : 'bg-ink-soft/50')}
            aria-hidden
          />
          {live ? 'Live' : 'Draft'}
        </span>
        {days !== null && (
          <span
            className={clsx(
              'absolute right-2.5 top-2.5 inline-flex h-6 items-center px-2 font-mono text-[0.625rem] tabular-nums backdrop-blur',
              days >= 0 && days <= 7 ? 'bg-gold text-black' : 'bg-ivory/85 text-ink-soft',
            )}
          >
            {countdown(e.firstStartsAt!)}
          </span>
        )}
        {/* Quick actions: always visible on touch, on hover with a mouse. */}
        <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex gap-1.5 transition-[opacity,transform] duration-200 can-hover:translate-y-1 can-hover:opacity-0 can-hover:group-focus-within:translate-y-0 can-hover:group-focus-within:opacity-100 can-hover:group-hover:translate-y-0 can-hover:group-hover:opacity-100">
          {!live && (
            <Link
              href={`/dashboard/events/${e.id}?tab=share`}
              className="press flex h-9 flex-1 items-center justify-center rounded-full bg-ivory text-[0.8125rem] text-ink hover:bg-ivory/90"
            >
              Publish to share
            </Link>
          )}
          {live && (
            <>
              <a
                href={whatsappShare(e)}
                target="_blank"
                rel="noopener"
                className="press flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-ivory text-[0.8125rem] text-ink hover:bg-ivory/90"
              >
                <WhatsAppIcon className="size-4 text-whatsapp" />
                Share
              </a>
              <button
                type="button"
                onClick={copy}
                aria-label={copied ? 'Link copied' : 'Copy website link'}
                data-tip={copied ? 'Copied' : 'Copy link'}
                className="press grid size-9 place-items-center rounded-full bg-ivory text-ink hover:bg-ivory/90"
              >
                {copied ? <Check className="size-4 text-leaf" /> : <Link2 className="size-4" />}
              </button>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-0 p-4">
        {/* The whole card opens the invitation; the action buttons above sit on top of this link. */}
        <Link
          href={`/dashboard/events/${e.id}`}
          className="line-clamp-1 text-[1.05rem] leading-snug after:absolute after:inset-0"
          lang={e.language}
        >
          {e.title}
        </Link>
        <p className="mt-1 line-clamp-1 font-mono text-[0.6875rem] text-ink-soft">
          {e.firstStartsAt
            ? new Date(e.firstStartsAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })
            : type.label.split(' / ')[0]}
          , {langName(e.language)}
        </p>
        <div className="mt-auto flex items-center gap-4 border-t border-ink/10 pt-3 font-mono text-[0.6875rem] text-ink-soft">
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${e.comingCount} coming`}
          >
            <Users className="size-3.5" aria-hidden />
            {e.comingCount.toLocaleString('en-IN')}
            <span className="sr-only">coming</span>
          </span>
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${e.viewCount} views`}
          >
            <Eye className="size-3.5" aria-hidden />
            {e.viewCount.toLocaleString('en-IN')}
            <span className="sr-only">views</span>
          </span>
          {!e.shared && (
            <button
              type="button"
              onClick={() => void remove(e)}
              disabled={deleting}
              aria-label={`${td('action')}: ${e.title}`}
              data-tip={td('action')}
              className="press relative z-10 -my-2 -mr-2 ml-auto grid size-9 place-items-center rounded-[var(--radius-control)] text-ink-soft transition-colors hover:bg-sindoor/10 hover:text-sindoor disabled:opacity-50"
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="size-4" aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------- Start, wording and help

const QUICK = [
  'wedding',
  'engagement',
  'haldi',
  'birthday',
  'griha-pravesh',
  'puja',
  'naming-ceremony',
] as const;

const WORDING_GUIDES = [
  ['wedding-invitation-wording', 'Wedding invitation wording'],
  ['marriage-invitation-message-for-whatsapp', 'WhatsApp messages for a wedding'],
  ['shadi-card-matter-in-hindi', 'Shadi card matter in Hindi'],
  ['birthday-invitation-message', 'Birthday invitation messages'],
] as const;

const TIPS = [
  ['when-to-send-wedding-invitations', 'When to send wedding invitations'],
  ['indian-wedding-rsvp-guide', 'Collecting RSVPs for an Indian wedding'],
  ['card-vs-video-vs-website-invitation', 'Card, video or website: which to send?'],
] as const;

function OccasionChips({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {QUICK.map((id) => {
        const t = EVENT_TYPES.find((x) => x.id === id);
        if (!t) return null;
        return (
          <li key={id}>
            <Link
              href={`/create?type=${id}`}
              className={clsx(
                'press inline-flex items-center border border-ink/10 transition-colors hover:border-ink/40 hover:bg-ink/[0.04]',
                size === 'sm' ? 'h-9 px-3 text-[0.8125rem]' : 'h-10 px-4 text-sm',
              )}
            >
              {t.label.split(' / ')[0]}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Below the list: start another invitation, find the right words, get help. */
function Resources({ showStart = true }: { showStart?: boolean }) {
  return (
    <section aria-labelledby="resources-title" className="mt-16">
      <h2 id="resources-title" className="sr-only">
        Start, wording ideas and help
      </h2>
      <div className={clsx('grid border-l border-t border-ink/10', showStart ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
        {showStart && (
        <div className="border-b border-r border-ink/10 p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="size-4 text-gold" aria-hidden />
            Start another invitation
          </p>
          <p className="mt-1 text-sm text-ink-soft">Pick the occasion and we fill in a matching design and wording.</p>
          <div className="mt-4">
            <OccasionChips size="sm" />
          </div>
          <Link
            href="/templates"
            className="tap-pad mt-4 inline-flex items-center gap-1.5 text-sm text-ink-soft underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink"
          >
            Browse all designs
          </Link>
        </div>
        )}
        <div className="border-b border-r border-ink/10 p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <PenLine className="size-4 text-gold" aria-hidden />
            Need the right words?
          </p>
          <p className="mt-1 text-sm text-ink-soft">Ready-to-copy wording for cards and WhatsApp messages.</p>
          <ul className="mt-3 divide-y divide-ink/10">
            {WORDING_GUIDES.map(([slug, label]) => (
              <li key={slug}>
                <Link href={`/blog/${slug}`} className="group flex items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                  {label}
                  <ArrowRight className="size-3.5 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-b border-r border-ink/10 p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <LifeBuoy className="size-4 text-gold" aria-hidden />
            Tips and help
          </p>
          <p className="mt-1 text-sm text-ink-soft">Short guides, answers, and a real person if you get stuck.</p>
          <ul className="mt-3 divide-y divide-ink/10">
            {TIPS.map(([slug, label]) => (
              <li key={slug}>
                <Link href={`/blog/${slug}`} className="group flex items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                  {label}
                  <ArrowRight className="size-3.5 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/faq" className="press inline-flex h-9 items-center border border-ink/10 px-3 text-[0.8125rem] hover:border-ink/40">
              FAQ
            </Link>
            {WHATSAPP_CHAT_URL ? (
              <a
                href={WHATSAPP_CHAT_URL}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-9 items-center gap-1.5 border border-ink/10 px-3 text-[0.8125rem] hover:border-ink/40"
              >
                <WhatsAppIcon className="size-4 text-whatsapp" />
                Chat with us
              </a>
            ) : (
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="press inline-flex h-9 items-center border border-ink/10 px-3 text-[0.8125rem] hover:border-ink/40"
              >
                Email support
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Empty state

const FIRST_STEPS = [
  ['Pick the occasion', 'Designs and wording that fit your tradition.'],
  ['Add names, dates and venue', 'Type in English; names appear in your script.'],
  ['Share on WhatsApp', 'Replies come back to this page.'],
] as const;

const OUTPUTS = [
  { Icon: ImageIcon, t: 'Invitation card', d: 'HD image for WhatsApp and a print-ready PDF.' },
  { Icon: Clapperboard, t: 'Video invite', d: 'A 9:16 video with music, sized to stay sharp on WhatsApp.' },
  { Icon: Globe, t: 'RSVP website', d: 'Every function, the venue map and replies on one link.' },
] as const;

function EmptyState() {
  return (
    <>
      <section className="mt-10 grid overflow-clip border border-ink/10 bg-ink/[0.02] lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-center p-6 sm:p-12">
          <span className="kicker mb-5">Start here</span>
          <h2 className="text-3xl sm:text-4xl">
            Make your first
            <br />
            <span className="text-ink-soft">invitation.</span>
          </h2>
          <ol className="mt-6 grid gap-3">
            {FIRST_STEPS.map(([t, d], k) => (
              <li key={t} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-ink/20 font-mono text-[0.6875rem]">
                  {k + 1}
                </span>
                <p className="text-sm">
                  {t}
                  <span className="block text-ink-soft">{d}</span>
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-8 font-mono text-xs text-ink-soft">What are you celebrating?</p>
          <div className="mt-3">
            <OccasionChips />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/create"
              className="press inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-on-primary hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden />
              Something else
            </Link>
            <p className="text-xs text-ink-soft">Free to make · about 2 minutes · no app for guests</p>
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
          One form, three ways to invite
        </h2>
        <ul className="mt-4 grid border-l border-t border-ink/10 sm:grid-cols-3">
          {OUTPUTS.map(({ Icon, t, d }) => (
            <li key={t} className="flex gap-3 border-b border-r border-ink/10 p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
              <div>
                <p className="text-sm font-medium">{t}</p>
                <p className="mt-1 text-sm text-ink-soft">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Resources showStart={false} />
    </>
  );
}
