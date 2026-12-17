'use client';

import {
  AUDIENCE_SEGMENT_INFO,
  AUDIENCE_SEGMENTS,
  NOTIFICATION_TYPE_INFO,
  type AudiencePreviewDto,
  type AudienceSegment,
  type AudienceSpec,
  type NotificationChannel,
  type NotificationType,
} from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useEffect, type ReactNode } from 'react';
import { Field, Select, Textarea } from '@/components/ui/field';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/use-debounced';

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
