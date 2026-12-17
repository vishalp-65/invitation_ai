'use client';

import { NOTIFICATION_CHANNEL_INFO, NOTIFICATION_CHANNELS, NOTIFICATION_TYPE_INFO, usesWhatsApp, type EmailOverviewDto, type NotificationChannel, type NotificationType } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { api } from '@/lib/api';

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
