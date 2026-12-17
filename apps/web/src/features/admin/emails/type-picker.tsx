'use client';

import { NOTIFICATION_CONSENT_LABELS, NOTIFICATION_TYPE_INFO, NOTIFICATION_TYPES, type NotificationType } from '@cardai/shared';
import { clsx } from 'clsx';
import { TypeDot } from './type-dot';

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
