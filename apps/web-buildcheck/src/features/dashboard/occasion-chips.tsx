'use client';

import { EVENT_TYPES } from '@cardai/shared';
import { clsx } from 'clsx';
import Link from 'next/link';

// ---------------------------------------------------------------- Start, wording and help

const QUICK = [
  'wedding',
  'engagement',
  'haldi',
  'birthday',
  'griha-pravesh',
  'puja',
  'naming-ceremony',
] as const;

export function OccasionChips({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {QUICK.map((id) => {
        const t = EVENT_TYPES.find((x) => x.id === id);
        if (!t) return null;
        return (
          <li key={id}>
            <Link
              href={`/create?type=${id}`}
              className={clsx(
                'press inline-flex items-center rounded-full border border-ink/15 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary',
                size === 'sm' ? 'h-9 px-3 text-[0.8125rem]' : 'h-10 px-4 text-sm',
              )}
            >
              {t.label.split(' / ')[0]}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
