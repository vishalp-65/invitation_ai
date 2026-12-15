'use client';

import type { EventDto } from '@cardai/shared';
import { ArrowRight, Brush, Globe } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { EventPhotos } from './event-photos';
import { IconTile } from './panel-ui';
import { PhotoBgForEvent } from './photo-bg-settings';
import { QrSettingsCard } from './qr-settings';

/** How the invitation looks: the two editors, then what the card, video and website all share. */
export function DesignPanel({ event, onUpgrade }: { event: EventDto; onUpgrade: () => void }) {
  const t = useTranslations('event');
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            [`/editor/${event.id}`, Brush, t('editCard')],
            [`/builder/${event.id}`, Globe, t('editSite')],
          ] as const
        ).map(([href, Icon, label]) => (
          <Link key={href} href={href} className="press group flex items-center gap-3.5 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 font-medium transition-colors hover:border-primary/40">
            <IconTile icon={Icon} />
            <span className="min-w-0 flex-1">{label}</span>
            <ArrowRight className="size-4 text-ink-soft transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden />
          </Link>
        ))}
      </div>
      <EventPhotos event={event} onUpgrade={onUpgrade} />
      <PhotoBgForEvent event={event} />
      <QrSettingsCard event={event} />
    </div>
  );
}
