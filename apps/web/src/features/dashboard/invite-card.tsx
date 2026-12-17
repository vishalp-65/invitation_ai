'use client';

import { clsx } from 'clsx';
import { Check, Eye, Link2, Loader2, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { copyText } from '@/lib/copy-text';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { useDeleteInvitation } from '@/features/event/use-delete-invitation';
import { type EventSummary, daysUntil, langName, shownDate, siteUrl, whatsappShare } from './event-summary';
import { useOccasionName } from './occasion-name';
import { type Output, OutputSwitch, Thumb } from './thumb';

export function InviteCard({ e }: { e: EventSummary }) {
  const t = useTranslations('home');
  const ti = useTranslations('insights');
  const locale = useLocale();
  const occasion = useOccasionName();
  const live = e.status === 'published';
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState<Output>('card');
  const { remove, deleting } = useDeleteInvitation();
  const td = useTranslations('deleteInvite');
  const days = e.firstStartsAt ? daysUntil(e.firstStartsAt, e.timezone) : null;

  const copy = async () => {
    if (!(await copyText(siteUrl(e.slug)))) return; // the share button still works
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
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
          {live ? t('live') : t('draft')}
        </span>
        {days !== null && (
          <span
            className={clsx(
              'absolute right-2.5 top-2.5 inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium tabular-nums backdrop-blur',
              days >= 0 && days <= 7 ? 'bg-primary text-on-primary' : 'bg-surface/90 text-ink-soft',
            )}
          >
            {days < 0 ? t('past') : days === 0 ? t('today') : days === 1 ? t('tomorrow') : t('inDays', { n: days })}
          </span>
        )}
        {/* Quick actions: always visible on touch, on hover with a mouse. */}
        <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex gap-1.5 transition-[opacity,transform] duration-200 can-hover:translate-y-1 can-hover:opacity-0 can-hover:group-focus-within:translate-y-0 can-hover:group-focus-within:opacity-100 can-hover:group-hover:translate-y-0 can-hover:group-hover:opacity-100">
          {!live && (
            <Link
              href={`/dashboard/events/${e.id}?tab=share`}
              className="press flex h-9 flex-1 items-center justify-center rounded-full bg-ivory text-[0.8125rem] text-ink hover:bg-ivory/90"
            >
              {t('publishFirst')}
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
                {t('share')}
              </a>
              <button
                type="button"
                onClick={copy}
                aria-label={copied ? t('copied') : t('copyLink')}
                data-tip={copied ? t('copied') : t('copyLink')}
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
            ? shownDate(e.firstStartsAt, locale, { day: 'numeric', month: 'short' }, e.timezone)
            : occasion(e.type)}
          , {langName(e.language)}
        </p>
        <div className="mt-auto flex items-center gap-4 border-t border-ink/10 pt-3 text-[0.8125rem] text-ink-soft">
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${ti('coming')}: ${e.comingCount}`}
          >
            <Users className="size-3.5 text-reply-yes" aria-hidden />
            {e.comingCount.toLocaleString('en-IN')}
            <span className="sr-only">{ti('coming')}</span>
          </span>
          <span
            className="inline-flex items-center gap-1 tabular-nums"
            title={`${t('opened')}: ${e.viewCount}`}
          >
            <Eye className="size-3.5 text-info" aria-hidden />
            {e.viewCount.toLocaleString('en-IN')}
            <span className="sr-only">{t('opened')}</span>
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
