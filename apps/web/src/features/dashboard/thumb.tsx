'use client';

import { getEventType } from '@cardai/shared';
import { clsx } from 'clsx';
import { Film, Globe, Image as ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { useNearViewport } from '@/lib/observe';
import type { EventSummary } from './event-summary';

export type Output = 'card' | 'video' | 'site';

// The drawing code (all card art) follows the page, so the list and its buttons can be used first.
const InvitationCover = dynamic(() => import('./cover').then((m) => m.InvitationCover), {
  ssr: false,
  loading: () => <div className="skeleton size-full !rounded-none" />,
});

/** The host's own invitation, whole (9:16), with their names. Loads once it is near the screen. */
export function Thumb({ e, output = 'card', className }: { e: EventSummary; output?: Output; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, { rootMargin: '300px' });
  return (
    <div ref={ref} aria-hidden className={clsx('aspect-[9/16] w-full overflow-hidden bg-mist', className)}>
      {near ? (
        <InvitationCover
          eventId={e.id}
          output={output}
          fallback={<div className="grid size-full place-items-center text-4xl">{getEventType(e.type).emoji}</div>}
        />
      ) : (
        <div className="skeleton size-full !rounded-none" />
      )}
    </div>
  );
}

const OUTPUTS = [
  ['card', ImageIcon],
  ['video', Film],
  ['site', Globe],
] as const;

/** Which of the invitation's three outputs its picture shows. */
export function OutputSwitch({ value, onChange, title, className }: { value: Output; onChange: (o: Output) => void; title: string; className?: string }) {
  const t = useTranslations('home');
  return (
    <div role="group" aria-label={title} className={clsx('grid grid-cols-3', className)}>
      {OUTPUTS.map(([id, Icon]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={t(id)}
          data-tip={t(id)}
          onClick={() => onChange(id)}
          className={clsx(
            'grid h-9 place-items-center transition-colors',
            value === id ? 'bg-primary/10 text-primary' : 'text-ink-soft hover:bg-ink/[0.04] hover:text-ink',
          )}
        >
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      ))}
    </div>
  );
}
