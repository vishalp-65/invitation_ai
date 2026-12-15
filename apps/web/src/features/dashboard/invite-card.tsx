'use client';

import { DEFAULT_TIME_ZONE, getEventType } from '@cardai/shared';
import { clsx } from 'clsx';
import { Check, Eye, Link2, Loader2, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { useDeleteInvitation } from '@/features/event/use-delete-invitation';
import { type EventSummary, countdown, daysUntil, langName, siteUrl, whatsappShare } from './event-summary';
import { type Output, OutputSwitch, Thumb } from './thumb';

export function InviteCard({ e }: { e: EventSummary }) {
  const type = getEventType(e.type);
  const live = e.status === 'published';
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState<Output>('card');
  const { remove, deleting } = useDeleteInvitation();
  const td = useTranslations('deleteInvite');
  const days = e.firstStartsAt ? daysUntil(e.firstStartsAt, e.timezone) : null;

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
        'group relative flex flex-col overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface transition-[border-color,opacity] duration-300 hover:border-ink/40',
        deleting && 'pointer-events-none opacity-50',
      )}
    >
      <div className="relative overflow-clip border-b border-ink/10">
        <Thumb
          e={e}
          output={output}
          className="transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.03]"
        />
        <span
          className={clsx(
            'absolute left-2.5 top-2.5 inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium backdrop-blur',
            live ? 'bg-reply-yes text-white dark:text-black' : 'bg-surface/90 text-ink-soft',
          )}
        >
          <span
            className={clsx('size-1.5 rounded-full', live ? 'bg-current' : 'bg-ink-soft/50')}
            aria-hidden
          />
          {live ? 'Live' : 'Draft'}
        </span>
        {days !== null && (
          <span
            className={clsx(
              'absolute right-2.5 top-2.5 inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium tabular-nums backdrop-blur',
              days >= 0 && days <= 7 ? 'bg-primary text-on-primary' : 'bg-surface/90 text-ink-soft',
            )}
          >
            {countdown(e.firstStartsAt!, e.timezone)}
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
      {/* Above the card's link, so it changes the picture instead of opening the invitation. */}
      <OutputSwitch value={output} onChange={setOutput} title={e.title} className="relative z-10 border-b border-ink/10" />
      <div className="flex flex-1 flex-col gap-0 p-4">
        {/* The whole card opens the invitation; the action buttons above sit on top of this link. */}
        <Link
          href={`/dashboard/events/${e.id}`}
          className="line-clamp-1 text-base font-medium leading-snug after:absolute after:inset-0"
          lang={e.language}
        >
          {e.title}
        </Link>
        <p className="mt-1 line-clamp-1 text-[0.8125rem] text-ink-soft">
          {e.firstStartsAt
            ? new Date(e.firstStartsAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                timeZone: e.timezone ?? DEFAULT_TIME_ZONE,
              })
            : type.label.split(' / ')[0]}
          , {langName(e.language)}
        </p>
        <div className="mt-auto flex items-center gap-4 border-t border-ink/10 pt-3 text-[0.8125rem] text-ink-soft">
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${e.comingCount} coming`}
          >
            <Users className="size-3.5 text-reply-yes" aria-hidden />
            {e.comingCount.toLocaleString('en-IN')}
            <span className="sr-only">coming</span>
          </span>
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${e.viewCount} views`}
          >
            <Eye className="size-3.5 text-info" aria-hidden />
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
