'use client';

import { BRAND } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowRight, LifeBuoy, PenLine, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { IconChip } from '@/components/ui/stats';
import { WHATSAPP_CHAT_URL } from '@/lib/whatsapp';
import { OccasionChips } from './occasion-chips';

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

/** Below the list: start another invitation, find the right words, get help. */
export function Resources({ showStart = true }: { showStart?: boolean }) {
  const t = useTranslations('home');
  const tn = useTranslations('nav');
  return (
    <section aria-labelledby="resources-title" className="mt-16">
      <h2 id="resources-title" className="sr-only">
        {t('help')}
      </h2>
      <div className={clsx('grid gap-3 lg:gap-4', showStart ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
        {showStart && (
        <div className="rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5 sm:p-6">
          <p className="flex items-center gap-3 text-base font-medium">
            <IconChip tone="brand">
              <Sparkles />
            </IconChip>
            {t('another')}
          </p>
          <p className="mt-3 text-sm text-ink-soft">{t('anotherHint')}</p>
          <div className="mt-4">
            <OccasionChips size="sm" />
          </div>
          <Link
            href="/templates"
            className="tap-pad mt-4 inline-flex items-center gap-1.5 text-sm text-ink-soft underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink"
          >
            {tn('allDesigns')}
          </Link>
        </div>
        )}
        <div className="rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5 sm:p-6">
          <p className="flex items-center gap-3 text-base font-medium">
            <IconChip tone="views">
              <PenLine />
            </IconChip>
            {t('words')}
          </p>
          <p className="mt-3 text-sm text-ink-soft">{t('wordsHint')}</p>
          <ul className="mt-3 divide-y divide-ink/10">
            {WORDING_GUIDES.map(([slug, label]) => (
              <li key={slug}>
                <Link href={`/blog/${slug}`} className="group flex items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                  {label}
                  <ArrowRight className="size-3.5 shrink-0 rtl:-scale-x-100 text-ink-soft transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5 sm:p-6">
          <p className="flex items-center gap-3 text-base font-medium">
            <IconChip tone="people">
              <LifeBuoy />
            </IconChip>
            {t('help')}
          </p>
          <p className="mt-3 text-sm text-ink-soft">{t('helpHint')}</p>
          <ul className="mt-3 divide-y divide-ink/10">
            {TIPS.map(([slug, label]) => (
              <li key={slug}>
                <Link href={`/blog/${slug}`} className="group flex items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                  {label}
                  <ArrowRight className="size-3.5 shrink-0 rtl:-scale-x-100 text-ink-soft transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/faq" className="press inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-[0.8125rem] hover:border-ink/40">
              FAQ
            </Link>
            {WHATSAPP_CHAT_URL ? (
              <a
                href={WHATSAPP_CHAT_URL}
                target="_blank"
                rel="noopener"
                className="press inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/15 px-4 text-[0.8125rem] hover:border-ink/40"
              >
                <WhatsAppIcon className="size-4 text-whatsapp" />
                {t('chat')}
              </a>
            ) : (
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="press inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-[0.8125rem] hover:border-ink/40"
              >
                {t('email')}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
