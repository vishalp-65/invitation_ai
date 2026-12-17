'use client';

import { clsx } from 'clsx';
import Link from 'next/link';
import { useOccasionName } from './occasion-name';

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
  const occasion = useOccasionName();
  return (
    <ul className="flex flex-wrap gap-2">
      {QUICK.map((id) => {
        return (
          <li key={id}>
            <Link
              href={`/create?type=${id}`}
              className={clsx(
                'press inline-flex items-center rounded-full border border-ink/15 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary',
                size === 'sm' ? 'h-9 px-3 text-[0.8125rem]' : 'h-10 px-4 text-sm',
              )}
            >
              {occasion(id)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
