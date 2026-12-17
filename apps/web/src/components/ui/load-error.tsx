'use client';

import { CloudOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from './button';

/** A list or report that could not be fetched: says so and offers to try again (never an empty list). */
export function LoadError({ onRetry, className }: { onRetry: () => unknown; className?: string }) {
  const t = useTranslations('common');
  return (
    <div role="alert" className={`flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink/15 px-6 py-14 text-center ${className ?? ''}`}>
      <span className="grid size-11 place-items-center rounded-full bg-ink/[0.07] text-primary">
        <CloudOff className="size-5" strokeWidth={1.6} aria-hidden />
      </span>
      <p className="mt-4 text-lg">{t('loadFailed')}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{t('loadFailedHint')}</p>
      <Button variant="line" size="sm" className="mt-5" onClick={() => void onRetry()}>
        {t('retry')}
      </Button>
    </div>
  );
}
