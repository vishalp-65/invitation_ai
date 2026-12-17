'use client';

import { useMemo } from 'react';
import { TrendChart } from '@/components/ui/charts';
import { duration, num } from '@/features/admin/ui';
import type { UserDetail } from './types';

/** Engaged time (tab open and in use) for this person, with the last 30 days drawn as bars. */
export function TimePanel({ time, daily }: { time: UserDetail['time']; daily: UserDetail['daily'] }) {
  const days = useMemo(() => {
    const by = new Map(daily.map((d) => [d.day, d.seconds]));
    return Array.from({ length: 30 }, (_, i) => {
      const day = new Date(Date.now() - (29 - i) * 86400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      return { day, value: Math.round(((by.get(day) ?? 0) / 60) * 10) / 10 };
    });
  }, [daily]);
  const cells: Array<[string, string]> = [
    ['Today', duration(time.today / 60)],
    ['7 days', duration(time.week / 60)],
    ['30 days', duration(time.month / 60)],
    ['12 months', duration(time.year / 60)],
  ];
  return (
    <div className="mx-5 mt-5 rounded-[var(--radius-control)] border border-ink/10">
      <div className="flex items-baseline justify-between gap-3 border-b border-ink/10 px-3 py-2">
        <p className="text-sm font-medium">Time in the app</p>
        <p className="text-xs text-ink-soft">
          {num(time.activeDays30)} of 30 days active · {duration(time.allTime / 60)} all time
        </p>
      </div>
      <dl className="grid grid-cols-4 border-b border-ink/10">
        {cells.map(([k, v]) => (
          <div key={k} className="border-r border-ink/10 px-3 py-2 last:border-0">
            <dt className="text-xs text-ink-soft">{k}</dt>
            <dd className="mt-1 text-sm tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="px-2 pb-1 pt-2">
        <TrendChart kind="bar" label="Minutes" data={days} format={(v) => duration(v)} />
      </div>
    </div>
  );
}
