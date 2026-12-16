'use client';

import {
  AUDIENCE_SEGMENT_INFO,
  AUDIENCE_SEGMENTS,
  MAIL_VARIABLES,
  NOTIFICATION_CONSENT_LABELS,
  NOTIFICATION_TYPE_INFO,
  NOTIFICATION_CHANNEL_INFO,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  usesWhatsApp,
  WHATSAPP_TEXT_MAX,
  type AudiencePreviewDto,
  type EmailOverviewDto,
  type MailAiMode,
  type MailAiResult,
  type NotificationChannel,
  type AudienceSegment,
  type AudienceSpec,
  type NotificationType,
} from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import {
  Bold,
  Braces,
  Heading2,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  Minus,
  MessageCircle,
  Monitor,
  MousePointerClick,
  Quote,
  Smartphone,
  Sparkles,
  Undo2,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Skeleton } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';

export type Locale = 'en' | 'hi';

export interface Rendered {
  subject: string;
  html: string;
  to?: string;
  whatsapp?: string;
}

/** The admin-written message, shared by campaigns and automations. */
export interface MessageDraft {
  type: NotificationType;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  couponCode: string;
  heroImageUrl: string;
  /** Optional Hindi version (empty = Hindi readers get the English text). */
  hi: HindiDraft;
  channel: NotificationChannel;
  /** WhatsApp message; empty = built from the heading, body and button. */
  whatsappText: string;
}

export interface HindiDraft {
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  whatsappText: string;
}

export const EMPTY_HI: HindiDraft = { subject: '', preheader: '', heading: '', body: '', ctaLabel: '', whatsappText: '' };
const hasHindi = (h: HindiDraft) => !!(h.subject.trim() || h.heading.trim() || h.body.trim());

export const EMPTY_MESSAGE: MessageDraft = {
  type: 'offer',
  subject: '',
  preheader: '',
  heading: '',
  body: '',
  ctaLabel: 'Browse designs',
  ctaUrl: '/templates',
  couponCode: '',
  heroImageUrl: '',
  hi: EMPTY_HI,
  channel: 'email',
  whatsappText: '',
};

/** API body for the message part (empty strings become null). */
export function messageJson(d: MessageDraft) {
  return {
    type: d.type,
    subject: d.subject,
    preheader: d.preheader || null,
    heading: d.heading,
    body: d.body,
    ctaLabel: d.ctaLabel || null,
    ctaUrl: d.ctaLabel ? d.ctaUrl || null : null,
    couponCode: d.type === 'offer' ? d.couponCode || null : null,
    heroImageUrl: d.heroImageUrl || null,
    hi: hasHindi(d.hi)
      ? { subject: d.hi.subject, preheader: d.hi.preheader || null, heading: d.hi.heading, body: d.hi.body, ctaLabel: d.hi.ctaLabel || null, whatsappText: d.hi.whatsappText.trim() || null }
      : null,
    channel: d.channel,
    whatsappText: d.whatsappText.trim() || null,
  };
}

export function messageFrom(m: {
  type: NotificationType;
  subject: string;
  preheader: string | null;
  heading: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  couponCode: string | null;
  heroImageUrl: string | null;
  hi?: { subject: string; preheader: string | null; heading: string; body: string; ctaLabel: string | null; whatsappText?: string | null } | null;
  channel?: NotificationChannel;
  whatsappText?: string | null;
}): MessageDraft {
  return {
    type: m.type,
    subject: m.subject,
    preheader: m.preheader ?? '',
    heading: m.heading,
    body: m.body,
    ctaLabel: m.ctaLabel ?? '',
    ctaUrl: m.ctaUrl ?? '',
    couponCode: m.couponCode ?? '',
    heroImageUrl: m.heroImageUrl ?? '',
    hi: m.hi
      ? { subject: m.hi.subject, preheader: m.hi.preheader ?? '', heading: m.hi.heading, body: m.hi.body, ctaLabel: m.hi.ctaLabel ?? '', whatsappText: m.hi.whatsappText ?? '' }
      : EMPTY_HI,
    channel: m.channel ?? 'email',
    whatsappText: m.whatsappText ?? '',
  };
}

export const messageValid = (d: MessageDraft) =>
  d.subject.trim().length >= 3 &&
  d.heading.trim().length >= 2 &&
  d.body.trim().length >= 10 &&
  !d.ctaLabel === !d.ctaUrl &&
  (!hasHindi(d.hi) || (d.hi.subject.trim().length >= 3 && d.hi.heading.trim().length >= 2 && d.hi.body.trim().length >= 10));

/** Hindi version started but not finished: it would be dropped on save. */
export const hindiIncomplete = (d: MessageDraft) => hasHindi(d.hi) && !(d.hi.subject.trim().length >= 3 && d.hi.heading.trim().length >= 2 && d.hi.body.trim().length >= 10);

/** Extra test recipients (teammates), remembered on this device. */
export function useTestRecipients() {
  const [text, setText] = useState('');
  useEffect(() => setText(localStorage.getItem('noyta.admin.testTo') ?? ''), []);
  const update = (v: string) => {
    setText(v);
    localStorage.setItem('noyta.admin.testTo', v);
  };
  const list = text
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    .slice(0, 5);
  return { text, setText: update, list };
}

export function TestRecipientsInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Also send tests to… (up to 5 teammate emails)"
      aria-label="Also send test emails to"
      className="h-8 w-full rounded-[var(--radius-control)] border border-ink/10 bg-transparent px-2.5 text-[0.8125rem] outline-none placeholder:text-ink-soft/70 focus:border-ink/40"
    />
  );
}

export async function call<T>(p: Promise<T>, ok?: string) {
  try {
    const r = await p;
    if (ok) toast.success(ok);
    return r;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong');
    throw e;
  }
}

export function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const TONE_COLOR = { accent: '#00628c', info: '#3c64c8', good: '#2c8a57', warn: '#b07415', bad: '#c23b33' } as const;

export function TypeDot({ type, className }: { type: NotificationType; className?: string }) {
  return <span aria-hidden className={clsx('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: TONE_COLOR[NOTIFICATION_TYPE_INFO[type].tone] }} />;
}

export function Group({ n, title, children, aside }: { n: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5 border-b border-ink/10 pb-5 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-soft">
          {n} — {title}
        </p>
        {aside}
      </div>
      {children}
    </div>
  );
}

// ---------------- Preview frame ----------------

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
  const seg = (on: boolean) => clsx('grid h-8 min-w-8 place-items-center rounded-[var(--radius-control)] px-2 text-[0.75rem] transition-colors', on ? 'bg-primary/12 text-primary' : 'text-ink-soft hover:text-ink');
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
      <div className="flex justify-center overflow-hidden bg-[#e9eff2] dark:bg-[#0d161a]">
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
            className="h-7 min-w-0 flex-1 bg-transparent text-[0.8125rem] outline-none placeholder:text-ink-soft/70"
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
export function WhatsAppBubble({ text, to }: { text?: string; to?: string }) {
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

// ---------------- Channel ----------------

export function ChannelPicker({ value, onChange, type, disabled }: { value: NotificationChannel; onChange: (c: NotificationChannel) => void; type: NotificationType; disabled?: boolean }) {
  const { data } = useQuery({ queryKey: ['admin', 'email-overview'], queryFn: () => api<EmailOverviewDto>('/admin/emails/overview'), staleTime: 30_000 });
  const marketing = NOTIFICATION_TYPE_INFO[type].consent === 'marketing';
  const ready = data ? (marketing ? data.whatsappConfigured.marketing : data.whatsappConfigured.updates) : true;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Send by">
        {NOTIFICATION_CHANNELS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            disabled={disabled}
            onClick={() => onChange(c)}
            title={NOTIFICATION_CHANNEL_INFO[c].hint}
            className={clsx(
              'h-8 rounded-[var(--radius-control)] border px-3 text-[0.8125rem] transition-colors',
              value === c ? 'border-primary bg-primary text-on-primary' : 'border-ink/15 text-ink-soft hover:border-ink/40 hover:text-ink',
            )}
          >
            {NOTIFICATION_CHANNEL_INFO[c].label}
          </button>
        ))}
      </div>
      <p className="text-xs text-ink-soft">{NOTIFICATION_CHANNEL_INFO[value].hint}</p>
      {usesWhatsApp(value) && !ready && (
        <p className="rounded-[var(--radius-control)] border border-sindoor/30 px-3 py-2 text-xs text-sindoor">
          WhatsApp is not set up for {marketing ? 'offers' : 'this type'} yet. It needs the WhatsApp Cloud API and an approved template with one variable
          ({marketing ? 'WHATSAPP_MARKETING_TEMPLATE, Marketing category' : 'WHATSAPP_UPDATE_TEMPLATE, Utility category'}). You can still draft and preview.
        </p>
      )}
    </div>
  );
}

// ---------------- Type picker ----------------

export function TypePicker({ value, onChange }: { value: NotificationType; onChange: (t: NotificationType) => void }) {
  const info = NOTIFICATION_TYPE_INFO[value];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Notification type">
        {NOTIFICATION_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={value === t}
            onClick={() => onChange(t)}
            className={clsx(
              'flex items-center gap-2 rounded-[var(--radius-control)] border px-2.5 py-2 text-left text-[0.8125rem] transition-colors',
              value === t ? 'border-primary bg-primary/8 text-ink' : 'border-ink/10 text-ink-soft hover:border-ink/30 hover:text-ink',
            )}
          >
            <TypeDot type={t} />
            <span className="min-w-0 leading-tight">{NOTIFICATION_TYPE_INFO[t].label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-ink-soft">
        {info.hint} <span className="text-ink">{NOTIFICATION_CONSENT_LABELS[info.consent]}.</span>
        {info.consent === 'service' && ' Only for genuine service notices: people cannot opt out of these.'}
      </p>
    </div>
  );
}

// ---------------- Audience picker ----------------

export interface AudienceDraft {
  segment: AudienceSegment;
  days: number | null;
  locale: 'any' | 'en' | 'hi';
  emailsText: string;
}

export const DEFAULT_AUDIENCE: AudienceDraft = { segment: 'all', days: null, locale: 'any', emailsText: '' };

export function audienceDraftFrom(s: AudienceSpec): AudienceDraft {
  return { segment: s.segment, days: s.days ?? null, locale: s.locale ?? 'any', emailsText: (s.emails ?? []).join('\n') };
}

const parseEmails = (t: string) => [...new Set(t.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];

export function audienceJson(a: AudienceDraft): AudienceSpec {
  const info = AUDIENCE_SEGMENT_INFO[a.segment];
  return {
    segment: a.segment,
    days: info.days ? (a.days ?? info.days.default) : null,
    locale: a.locale,
    emails: a.segment === 'emails' ? parseEmails(a.emailsText) : null,
  };
}

export function AudiencePicker({
  value,
  onChange,
  type,
  disabled,
  onPreview,
  note,
  channel = 'email',
}: {
  value: AudienceDraft;
  onChange: (a: AudienceDraft) => void;
  type: NotificationType;
  channel?: NotificationChannel;
  disabled?: boolean;
  onPreview?: (p: AudiencePreviewDto | undefined) => void;
  note?: ReactNode;
}) {
  const info = AUDIENCE_SEGMENT_INFO[value.segment];
  const spec = useDebounced(audienceJson(value), 400);
  const { data, isFetching } = useQuery({
    queryKey: ['admin', 'audience', spec, type, channel],
    queryFn: () => api<AudiencePreviewDto>('/admin/emails/audience', { method: 'POST', json: { audience: spec, type, channel } }),
    enabled: spec.segment !== 'emails' || !!spec.emails?.length,
    placeholderData: (prev) => prev,
  });
  useEffect(() => onPreview?.(data), [data, onPreview]);
  const consent = NOTIFICATION_TYPE_INFO[type].consent;
  const days = value.days ?? info.days?.default ?? null;
  const set = (p: Partial<AudienceDraft>) => onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <Field label="Who">
          {(id) => (
            <Select id={id} value={value.segment} disabled={disabled} onChange={(e) => set({ segment: e.target.value as AudienceSegment, days: null })}>
              {AUDIENCE_SEGMENTS.map((s) => (
                <option key={s} value={s}>
                  {AUDIENCE_SEGMENT_INFO[s].label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Language">
          {(id) => (
            <Select id={id} value={value.locale} disabled={disabled} onChange={(e) => set({ locale: e.target.value as AudienceDraft['locale'] })}>
              <option value="any">Any</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </Select>
          )}
        </Field>
      </div>
      <p className="-mt-2 text-xs text-ink-soft">{info.hint}</p>
      {info.days && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[0.8125rem] text-ink-soft">{info.days.label}</span>
          {info.days.options.map((d) => (
            <button
              key={d}
              type="button"
              disabled={disabled}
              onClick={() => set({ days: d })}
              aria-pressed={days === d}
              className={clsx(
                'h-8 rounded-[var(--radius-control)] border px-3 text-[0.8125rem] tabular-nums transition-colors',
                days === d ? 'border-primary bg-primary text-on-primary' : 'border-ink/15 text-ink-soft hover:border-ink/40 hover:text-ink',
              )}
            >
              {d} days
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={365}
            disabled={disabled}
            value={days ?? ''}
            onChange={(e) => set({ days: e.target.value ? Math.max(1, Math.min(365, Number(e.target.value))) : null })}
            aria-label="Custom number of days"
            className="h-8 w-20 rounded-[var(--radius-control)] border border-ink/15 bg-transparent px-2 text-[0.8125rem] tabular-nums"
          />
        </div>
      )}
      {value.segment === 'emails' && (
        <Field label="Email addresses" hint={`${parseEmails(value.emailsText).length} valid. Only people with a Noyta account and a verified email get it.`}>
          {(id) => <Textarea id={id} rows={4} disabled={disabled} value={value.emailsText} onChange={(e) => set({ emailsText: e.target.value })} placeholder={'priya@example.com\narjun@example.com'} />}
        </Field>
      )}
      <div className="flex flex-col gap-1.5 rounded-[var(--radius-control)] border border-ink/10 bg-surface px-3.5 py-3">
        <p className="flex items-baseline gap-2 text-[0.875rem]">
          <span className={clsx('font-display text-xl', isFetching && 'opacity-50')}>{data ? data.count.toLocaleString('en-IN') : '…'}</span>
          <span className="text-ink-soft">{data?.count === 1 ? 'person can get it now' : 'people can get it now'}</span>
        </p>
        {data && channel !== 'email' && (
          <p className="text-xs tabular-nums text-ink-soft">
            {data.email.toLocaleString('en-IN')} by email · {data.whatsapp.toLocaleString('en-IN')} on WhatsApp
          </p>
        )}
        {!!data?.excluded && (
          <p className="text-xs text-ink-soft">
            {data.excluded.toLocaleString('en-IN')} more in this group are left out{' '}
            {consent === 'marketing' ? '(not opted in to offers, or emailed an offer in the last few days)' : consent === 'updates' ? '(turned off update emails)' : ''}.
          </p>
        )}
        {!!data?.sample.length && (
          <p className="truncate text-xs text-ink-soft" title={data.sample.map((s) => s.email).join(', ')}>
            e.g. {data.sample.slice(0, 3).map((s) => s.name || s.email).join(', ')}
            {data.count > 3 ? '…' : ''}
          </p>
        )}
        {note}
      </div>
    </div>
  );
}

// ---------------- Message fields ----------------

type Snippet = { label: string; icon: typeof Bold; wrap?: [string, string]; line?: string; block?: string };
const SNIPPETS: Snippet[] = [
  { label: 'Bold', icon: Bold, wrap: ['**', '**'] },
  { label: 'Link', icon: Link2, wrap: ['[', '](/templates)'] },
  { label: 'Sub-heading', icon: Heading2, line: '## ' },
  { label: 'Bullet list', icon: List, block: '- First point\n- Second point' },
  { label: 'Numbered list', icon: ListOrdered, block: '1. First step\n2. Second step' },
  { label: 'Callout box', icon: Quote, block: '> **Good to know**\n> Write the note here.' },
  { label: 'Divider', icon: Minus, block: '---' },
  { label: 'Image', icon: ImageIcon, block: '![Describe the image](https://)' },
  { label: 'Extra button', icon: MousePointerClick, block: '[[Button text|/templates]]' },
];

function BodyEditor({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [showVars, setShowVars] = useState(false);

  function insert(s: Snippet | { text: string }) {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const sel = value.slice(start, end);
    let text: string;
    let caret: number;
    if ('text' in s) {
      text = s.text;
      caret = start + text.length;
    } else if (s.wrap) {
      text = `${s.wrap[0]}${sel || s.label.toLowerCase()}${s.wrap[1]}`;
      caret = start + text.length;
    } else if (s.line) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const next = value.slice(0, lineStart) + s.line + value.slice(lineStart);
      onChange(next);
      requestAnimationFrame(() => el?.setSelectionRange(start + s.line!.length, start + s.line!.length));
      return;
    } else {
      const before = value.slice(0, start).replace(/\s*$/, '');
      const pre = before ? '\n\n' : '';
      text = `${pre}${s.block}\n\n`;
      const next = before + text + value.slice(end).replace(/^\s*/, '');
      onChange(next);
      const pos = before.length + text.length;
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(pos, pos);
      });
      return;
    }
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-[var(--radius-control)] border border-ink/15 focus-within:border-ink/50">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-ink/10 bg-ink/[0.02] px-1.5 py-1">
        {SNIPPETS.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={disabled}
            title={s.label}
            aria-label={s.label}
            onClick={() => insert(s)}
            className="grid size-7 place-items-center rounded text-ink-soft transition-colors hover:bg-ink/[0.07] hover:text-ink"
          >
            <s.icon className="size-3.5" strokeWidth={1.9} />
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-ink/10" />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShowVars((v) => !v)}
          aria-expanded={showVars}
          className={clsx('inline-flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors', showVars ? 'bg-ink/[0.08] text-ink' : 'text-ink-soft hover:bg-ink/[0.07] hover:text-ink')}
        >
          <Braces className="size-3.5" strokeWidth={1.9} /> Personalise
        </button>
      </div>
      {showVars && (
        <div className="flex flex-wrap gap-1 border-b border-ink/10 px-2 py-2">
          {MAIL_VARIABLES.map((v) => (
            <button
              key={v.key}
              type="button"
              title={`e.g. ${v.sample}`}
              onClick={() => insert({ text: v.key === 'firstName' ? '{{firstName|there}}' : `{{${v.key}}}` })}
              className="rounded border border-ink/10 px-2 py-0.5 font-mono text-[0.6875rem] text-ink-soft transition-colors hover:border-ink/30 hover:text-ink"
            >
              {v.label}
            </button>
          ))}
          <p className="w-full pt-1 text-[0.6875rem] text-ink-soft">Works in the subject, heading, body and button. {'{{firstName|there}}'} uses “there” when the name is missing.</p>
        </div>
      )}
      <textarea
        ref={ref}
        value={value}
        disabled={disabled}
        maxLength={10000}
        rows={11}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Body"
        placeholder={'Write your message. Blank line = new paragraph.\n\n- Lists start with a dash\n> Callouts start with >'}
        className="min-h-48 resize-y bg-transparent px-3 py-2.5 font-[inherit] text-[0.875rem] leading-relaxed outline-none"
      />
    </div>
  );
}

export function MessageFields({
  value,
  onChange,
  disabled,
  coupons,
  start = 1,
  lang = 'en',
  onLang,
}: {
  value: MessageDraft;
  onChange: (p: Partial<MessageDraft>) => void;
  disabled?: boolean;
  coupons?: Array<{ code: string; active: boolean }>;
  start?: number;
  /** Which version is being edited; the preview follows it. */
  lang?: Locale;
  onLang?: (l: Locale) => void;
}) {
  const n = (i: number) => String(start + i).padStart(2, '0');
  const isReport = value.type === 'invitation_report';
  const hi = lang === 'hi';
  // In Hindi mode the text fields edit the Hindi version; links, images and codes stay shared.
  const v = hi ? value.hi : value;
  const set = (p: Partial<HindiDraft>) => (hi ? onChange({ hi: { ...value.hi, ...p } }) : onChange(p));
  const langSwitch = onLang && (
    <div className="flex gap-1" role="group" aria-label="Message language">
      {(['en', 'hi'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onLang(l)}
          aria-pressed={lang === l}
          className={clsx('h-7 rounded px-2.5 text-xs transition-colors', lang === l ? 'bg-primary text-on-primary' : 'text-ink-soft hover:bg-ink/[0.06] hover:text-ink')}
        >
          {l === 'en' ? 'English' : `हिंदी${hasHindi(value.hi) ? ' ✓' : ''}`}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {hi && (
        <p className="-mb-1 rounded-[var(--radius-control)] border border-ink/10 bg-surface px-3 py-2 text-xs leading-relaxed text-ink-soft">
          Hindi version for people whose language is Hindi. Leave it empty and they get the English text. Links, banner, coupon and variables are shared.
          {hindiIncomplete(value) && <span className="block text-sindoor">Fill the subject, heading and body, or it will not be used.</span>}
        </p>
      )}
      {!disabled && <AiAssist value={value} onChange={onChange} />}
      <Group n={n(0)} title="Inbox" aside={langSwitch}>
        <Field label="Subject" hint={`${v.subject.length}/150 · Under 60 characters reads best on phones.`}>
          {(id) => <Input id={id} lang={lang} value={v.subject} maxLength={150} onChange={(e) => set({ subject: e.target.value })} placeholder={hi ? value.subject || 'शादी का मौसम: वीडियो निमंत्रण पर 25% छूट' : 'Wedding season: 25% off video invites'} />}
        </Field>
        <Field label="Preview line (optional)" hint="Grey text shown after the subject in Gmail.">
          {(id) => <Input id={id} lang={lang} value={v.preheader} maxLength={160} onChange={(e) => set({ preheader: e.target.value })} placeholder={hi ? value.preheader : undefined} />}
        </Field>
      </Group>

      <Group n={n(1)} title="Message">
        <Field label="Heading">{(id) => <Input id={id} lang={lang} value={v.heading} maxLength={150} onChange={(e) => set({ heading: e.target.value })} placeholder={hi ? value.heading : 'Wedding season is here'} />}</Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Body</span>
          <BodyEditor key={lang} value={v.body} onChange={(body) => set({ body })} disabled={disabled} />
          <span className="text-xs text-ink-soft">
            A greeting with their first name is added for you, in their language.{isReport && ' Each host’s own invitation numbers are added below your text.'}
          </span>
        </div>
        <Field label="Banner image (optional)" hint="A https:// image link shown at the top. 1200×600 works well.">
          {(id) => <Input id={id} value={value.heroImageUrl} maxLength={1000} onChange={(e) => onChange({ heroImageUrl: e.target.value })} placeholder="https://…" />}
        </Field>
        {value.type === 'offer' && (
          <Field label="Coupon code (optional)" hint="Shown in a large box. Must exist under Offers & pricing.">
            {(id) => (
              <>
                <Input id={id} list="coupon-codes" value={value.couponCode} onChange={(e) => onChange({ couponCode: e.target.value.toUpperCase() })} className="font-mono tracking-wide" />
                <datalist id="coupon-codes">
                  {coupons?.filter((c) => c.active).map((c) => <option key={c.code} value={c.code} />)}
                </datalist>
              </>
            )}
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field label="Button text">{(id) => <Input id={id} lang={lang} value={v.ctaLabel} maxLength={40} onChange={(e) => set({ ctaLabel: e.target.value })} placeholder={hi ? value.ctaLabel || 'डिज़ाइन देखें' : 'Browse designs'} />}</Field>
          <Field label="Button link" hint="/templates, a https:// link, or {{eventLink}}.">
            {(id) => <Input id={id} value={value.ctaUrl} maxLength={500} onChange={(e) => onChange({ ctaUrl: e.target.value })} />}
          </Field>
        </div>
      </Group>
      {usesWhatsApp(value.channel) && (
        <Group n={n(2)} title="WhatsApp message">
          <Field
            label={hi ? 'WhatsApp text (Hindi)' : 'WhatsApp text'}
            hint={`${v.whatsappText.length}/${WHATSAPP_TEXT_MAX} · One paragraph; *bold* and {{variables}} work. Leave empty to use the heading, body and button. The template footer adds "Reply STOP to opt out".`}
          >
            {(id) => (
              <Textarea
                id={id}
                lang={lang}
                rows={4}
                value={v.whatsappText}
                maxLength={WHATSAPP_TEXT_MAX}
                disabled={disabled}
                onChange={(e) => set({ whatsappText: e.target.value })}
                placeholder={hi ? value.whatsappText || 'खाली छोड़ें तो ईमेल से बन जाएगा' : 'Hi {{firstName}}, wedding season offer: 25% off video invites till Sunday with code *SHAADI25*. https://noyta.in/designs'}
              />
            )}
          </Field>
        </Group>
      )}
    </>
  );
}

// ---------------- Write with AI ----------------

const AI_ACTIONS: Array<{ mode: MailAiMode; label: string; needs: 'body' | 'any' }> = [
  { mode: 'rewrite', label: 'Polish', needs: 'body' },
  { mode: 'shorter', label: 'Shorter', needs: 'body' },
  { mode: 'warmer', label: 'Warmer', needs: 'body' },
  { mode: 'urgent', label: 'More urgent', needs: 'body' },
  { mode: 'subjects', label: 'Subject ideas', needs: 'body' },
  { mode: 'translate', label: 'Hindi version', needs: 'body' },
  { mode: 'whatsapp', label: 'WhatsApp version', needs: 'body' },
];

/**
 * Drafts or improves the message with a text model. Results fill the fields (one step of undo);
 * the admin still reviews the preview and sends a test before anything goes out.
 */
export function AiAssist({ value, onChange }: { value: MessageDraft; onChange: (p: Partial<MessageDraft>) => void }) {
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState('');
  const [withHindi, setWithHindi] = useState(false);
  const [busy, setBusy] = useState<MailAiMode | null>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [undo, setUndo] = useState<MessageDraft | null>(null);
  const hasBody = value.body.trim().length >= 10;

  const run = async (mode: MailAiMode) => {
    setBusy(mode);
    try {
      const r = await api<MailAiResult>('/admin/emails/ai', {
        method: 'POST',
        json: {
          mode,
          brief,
          type: value.type,
          withHindi: withHindi || mode === 'translate',
          current: {
            subject: value.subject,
            preheader: value.preheader,
            heading: value.heading,
            body: value.body,
            ctaLabel: value.ctaLabel,
            ctaUrl: value.ctaUrl,
            couponCode: value.couponCode,
            whatsappText: value.whatsappText,
          },
        },
      });
      if (mode === 'subjects') {
        setIdeas(r.subjectIdeas ?? []);
        if (!r.subjectIdeas?.length) toast.error('No ideas came back. Try again.');
        return;
      }
      const patch: Partial<MessageDraft> = {};
      for (const k of ['subject', 'preheader', 'heading', 'body', 'ctaLabel', 'ctaUrl', 'whatsappText'] as const) {
        if (r[k] !== undefined) patch[k] = r[k];
      }
      if (r.hi) patch.hi = { ...value.hi, ...Object.fromEntries(Object.entries(r.hi).filter(([, v]) => !!v)) };
      if (!Object.keys(patch).length) {
        toast.error('The AI returned nothing usable. Try again or add more detail.');
        return;
      }
      setUndo(value);
      onChange(patch);
      setIdeas([]);
      toast.success(mode === 'translate' ? 'Hindi version written. Switch to हिंदी to review it.' : 'Done. Review it in the preview before sending.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'AI is not available right now');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-[var(--radius-card)] border border-ink/10">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Sparkles className="size-4 text-ink-soft" aria-hidden />
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[0.875rem] font-medium hover:underline">
          Write with AI
        </button>
        {!open && <span className="text-xs text-ink-soft">Draft from a one-line brief, polish, translate to Hindi or make the WhatsApp version.</span>}
        {undo && (
          <button
            type="button"
            onClick={() => {
              onChange(undo);
              setUndo(null);
            }}
            className="ml-auto inline-flex items-center gap-1 text-xs text-ink-soft hover:text-ink"
          >
            <Undo2 className="size-3.5" aria-hidden /> Undo AI change
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-ink/10 px-4 py-3">
          <Textarea
            rows={3}
            value={brief}
            maxLength={2000}
            onChange={(e) => setBrief(e.target.value)}
            aria-label="What is this message about?"
            placeholder="What is it about? e.g. Wedding season sale, 25% off video invitations till 15 Dec with code SHAADI25, for people who made a card but never a video."
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!!busy || brief.trim().length < 8}
              onClick={() => void run('draft')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-primary px-3 text-[0.8125rem] text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              <Sparkles className="size-3.5" aria-hidden /> {busy === 'draft' ? 'Writing…' : hasBody ? 'Draft again' : 'Draft it'}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
              <input type="checkbox" checked={withHindi} onChange={(e) => setWithHindi(e.target.checked)} className="size-3.5 accent-[var(--color-primary)]" />
              Also write Hindi
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AI_ACTIONS.map((a) => (
              <button
                key={a.mode}
                type="button"
                disabled={!!busy || (a.needs === 'body' && !hasBody)}
                onClick={() => void run(a.mode)}
                className="h-7 rounded-[var(--radius-control)] border border-ink/15 px-2.5 text-xs text-ink-soft transition-colors hover:border-ink/40 hover:text-ink disabled:opacity-40"
              >
                {busy === a.mode ? '…' : a.label}
              </button>
            ))}
          </div>
          {!!ideas.length && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-ink-soft">Pick a subject:</p>
              {ideas.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setUndo(value);
                    onChange({ subject: s });
                    setIdeas([]);
                  }}
                  className="rounded-[var(--radius-control)] border border-ink/10 px-3 py-1.5 text-left text-[0.8125rem] hover:border-ink/40"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <p className="text-[0.6875rem] text-ink-soft">AI can get facts wrong. Check offers, dates and links in the preview, and send yourself a test.</p>
        </div>
      )}
    </section>
  );
}
