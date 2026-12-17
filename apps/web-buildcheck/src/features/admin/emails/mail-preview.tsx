'use client';

import { usesWhatsApp, type AudiencePreviewDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { MessageCircle, Monitor, Smartphone, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Skeleton } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import { useDebounced } from '@/lib/use-debounced';
import type { Locale, MessageDraft } from './message-draft';

export interface Rendered {
  subject: string;
  html: string;
  to?: string;
  whatsapp?: string;
}

/** Sandboxed (no scripts, no same-origin) so admin-written copy can never run in the admin app. */
export function MailFrame({
  html,
  subject,
  tall,
  locale,
  onLocale,
  toolbar,
  to,
}: {
  html?: string;
  subject?: string;
  tall?: boolean;
  locale: Locale;
  onLocale: (l: Locale) => void;
  toolbar?: ReactNode;
  to?: string;
}) {
  const [width, setWidth] = useState<'desktop' | 'mobile'>('desktop');
  const seg = (on: boolean) => clsx('grid h-8 min-w-8 place-items-center rounded-[var(--radius-control)] px-2 text-[0.75rem] transition-colors', on ? 'bg-ink/[0.07] text-primary' : 'text-ink-soft hover:text-ink');
  return (
    <div className="flex w-full min-w-0 flex-col rounded-[var(--radius-card)] border border-ink/10 bg-surface xl:sticky xl:top-4 xl:self-start">
      <div className="flex items-center gap-3 border-b border-ink/10 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.8125rem]">
            <span className="mr-2 text-xs text-ink-soft">Subject</span>
            {subject ?? '—'}
          </p>
          {to && (
            <p className="truncate text-xs text-ink-soft">
              <span className="mr-2 text-xs">To</span>
              {to}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1" role="group" aria-label="Preview language">
          {(['en', 'hi'] as const).map((l) => (
            <button key={l} type="button" onClick={() => onLocale(l)} aria-pressed={locale === l} className={seg(locale === l)}>
              {l === 'en' ? 'EN' : 'हि'}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 gap-1" role="group" aria-label="Preview width">
          {(
            [
              ['desktop', Monitor],
              ['mobile', Smartphone],
            ] as const
          ).map(([w, Icon]) => (
            <button key={w} type="button" onClick={() => setWidth(w)} aria-pressed={width === w} aria-label={`${w} preview`} className={seg(width === w)}>
              <Icon className="size-4" strokeWidth={1.75} />
            </button>
          ))}
        </div>
      </div>
      {toolbar}
      <div className="flex justify-center overflow-hidden bg-[#f0f0f0] dark:bg-black">
        {html ? (
          <iframe
            title="Email preview"
            sandbox=""
            srcDoc={html}
            className={clsx('block border-0 bg-transparent transition-[width] duration-200', width === 'mobile' ? 'w-[375px] max-w-full' : 'w-full', tall ? 'h-[760px]' : 'h-[720px]')}
          />
        ) : (
          <Skeleton className={clsx('m-6 w-full', tall ? 'h-[700px]' : 'h-[660px]')} />
        )}
      </div>
    </div>
  );
}

/** Live preview of a draft, optionally rendered for a real account. */
export function LivePreview({
  draft,
  sample,
  locale: controlled,
  onLocale,
}: {
  draft: MessageDraft;
  sample?: AudiencePreviewDto['sample'];
  locale?: Locale;
  onLocale?: (l: Locale) => void;
}) {
  const [own, setOwn] = useState<Locale>('en');
  const locale = controlled ?? own;
  const setLocale = onLocale ?? setOwn;
  const [as, setAs] = useState('');
  const debounced = useDebounced({ ...draft, previewAs: as.includes('@') ? as.trim() : '' }, 350);
  const { data, error } = useQuery({
    queryKey: ['admin', 'campaign-preview', debounced, locale],
    queryFn: () => api<Rendered>('/admin/emails/campaigns/preview', { method: 'POST', json: { ...debounced, locale } }),
    placeholderData: (prev) => prev,
    retry: false,
  });
  const wa = usesWhatsApp(draft.channel);
  const emailToo = draft.channel !== 'whatsapp';
  return (
    <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:self-start">
      {wa && <WhatsAppBubble text={data?.whatsapp} to={draft.channel === 'email_else_whatsapp' ? 'People without email' : undefined} />}
      {emailToo && <MailFrame
      html={data?.html}
      subject={data?.subject}
      to={data?.to}
      locale={locale}
      onLocale={setLocale}
      toolbar={
        <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 px-4 py-2">
          <UserRound className="size-3.5 text-ink-soft" aria-hidden />
          <input
            value={as}
            onChange={(e) => setAs(e.target.value)}
            list="preview-as-people"
            placeholder="Preview as… (any user's email, blank = sample person)"
            aria-label="Preview as user"
            className="h-7 min-w-0 flex-1 bg-transparent text-[0.8125rem] outline-none placeholder:text-ink-soft"
          />
          <datalist id="preview-as-people">
            {sample?.map((p) => <option key={p.email} value={p.email}>{p.name ?? ''}</option>)}
          </datalist>
          {error && as && <span className="text-xs text-sindoor">{error instanceof ApiError ? error.message : 'Not found'}</span>}
        </div>
      }
    />}
    </div>
  );
}

/** How the WhatsApp message will look on a phone. */
function WhatsAppBubble({ text, to }: { text?: string; to?: string }) {
  // WhatsApp's own *bold* markup, shown as bold; everything else is plain text.
  const parts = (text ?? '').split(/(\*[^*\n]+\*)/g);
  return (
    <section aria-label="WhatsApp preview" className="overflow-hidden rounded-[var(--radius-card)] border border-ink/10 bg-surface">
      <header className="flex items-center gap-2 border-b border-ink/10 px-4 py-2.5 text-[0.8125rem]">
        <MessageCircle className="size-4 text-[#1f9d55]" aria-hidden />
        <span className="font-medium">WhatsApp</span>
        <span className="text-ink-soft">{to ?? 'Approved template, one message'}</span>
      </header>
      <div className="bg-[#efe7dd] px-4 py-5 dark:bg-[#0b141a]">
        <div className="max-w-[22rem] whitespace-pre-wrap break-words rounded-lg rounded-tl-none bg-white px-3 py-2 text-[0.875rem] leading-relaxed text-[#111b21] dark:bg-[#202c33] dark:text-[#e9edef]">
          {text ? parts.map((p, i) => (p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <strong key={i}>{p.slice(1, -1)}</strong> : <span key={i}>{p}</span>)) : <span className="opacity-60">…</span>}
          <span className="mt-1 block text-right text-[0.6875rem] opacity-50">Noyta</span>
        </div>
      </div>
    </section>
  );
}
