import { NOTIFICATION_TYPE_INFO, type NotificationType } from '@cardai/shared';
import { clsx } from 'clsx';

const TONE_COLOR = { accent: '#c2186f', info: '#3c64c8', good: '#2c8a57', warn: '#b07415', bad: '#c23b33' } as const;

export function TypeDot({ type, className }: { type: NotificationType; className?: string }) {
  return <span aria-hidden className={clsx('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: TONE_COLOR[NOTIFICATION_TYPE_INFO[type].tone] }} />;
}
