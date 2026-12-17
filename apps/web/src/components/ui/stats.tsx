import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/**
 * Static number displays shared by the host dashboard, the invitation workspace and the admin
 * console: figures, progress, split bars and rings. Interactive charts live in `./charts`.
 * Same rules everywhere: 13px sans labels in quiet ink, figures in ink, colour only on the mark.
 * Single figures use normal digits; `tabular-nums` is for columns that line up (legends, tables).
 */

export const statLabel = 'text-[0.8125rem] text-ink-soft';
const count = (v: number) => v.toLocaleString('en-IN');

export interface StatItem {
  label: string;
  value: ReactNode;
  /** Small text after the figure, e.g. "62%". */
  note?: ReactNode;
}

/** What a figure is about, not how good it is: the same colour means the same thing on every page. */
export type StatTone = 'brand' | 'people' | 'views' | 'waiting';
const CHIP: Record<StatTone, string> = {
  brand: 'bg-ink/[0.07] text-primary',
  people: 'bg-reply-yes/12 text-reply-yes',
  views: 'bg-info/12 text-info',
  waiting: 'bg-reply-maybe/15 text-reply-maybe',
};

/** The tone as plain text colour, for a bare icon beside a label. */
const TONE_TEXT: Record<StatTone, string> = { brand: 'text-ink', people: 'text-reply-yes', views: 'text-info', waiting: 'text-reply-maybe' };

/** Round coloured icon that marks a figure or a section. */
export function IconChip({ tone = 'brand', children, className }: { tone?: StatTone; children: ReactNode; className?: string }) {
  return (
    <span className={clsx('grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[1.1rem]', CHIP[tone], className)} aria-hidden>
      {children}
    </span>
  );
}

/** One headline figure on its own card. */
export function StatCard({ label, value, hint, delta, icon, tone = 'brand' }: { label: string; value: ReactNode; hint?: ReactNode; delta?: ReactNode; icon?: ReactNode; tone?: StatTone }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-2">
        {icon && (
          <span className={clsx('mt-px shrink-0 [&_svg]:size-4', TONE_TEXT[tone])} aria-hidden>
            {icon}
          </span>
        )}
        <span className={clsx(statLabel, 'min-w-0 leading-snug')}>{label}</span>
      </div>
      <div className="mt-1.5 font-display text-[1.875rem] font-medium leading-none tracking-[-0.03em] sm:text-[2.375rem]">{value}</div>
      {delta}
      {hint && <div className="text-[0.8125rem] leading-snug text-ink-soft">{hint}</div>}
    </div>
  );
}

/** A row of figures in one frame. */
export function StatGrid({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <dl className={clsx('grid grid-cols-3 divide-x divide-ink/10 overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface rtl:divide-x-reverse', className)}>
      {items.map(({ label, value, note }) => (
        <div key={label} className="flex min-w-0 flex-col gap-1.5 px-3.5 py-3.5 sm:px-5 sm:py-4">
          <dt className={clsx(statLabel, 'leading-snug [overflow-wrap:anywhere]')}>{label}</dt>
          {/* mt-auto keeps the figures on one line when a translated label wraps. */}
          <dd className="mt-auto flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-xl font-medium leading-none sm:text-[1.625rem]">{typeof value === 'number' ? count(value) : value}</span>
            {note && <span className="text-[0.8125rem] leading-none text-ink-soft">{note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** How far along something is. */
export function ProgressBar({
  value,
  max = 100,
  label,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  className?: string;
}) {
  const share = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={clsx('h-1.5 overflow-clip rounded-full bg-ink/10', className)}
    >
      <div
        className="h-full rounded-full bg-rani transition-[width] duration-500"
        style={{ width: `${share}%` }}
      />
    </div>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** One colour per answer, the same on every ring, bar and pill. */
export const REPLY_COLORS = {
  yes: 'var(--color-reply-yes)',
  maybe: 'var(--color-reply-maybe)',
  no: 'var(--color-reply-no)',
  waiting: 'var(--color-reply-waiting)',
} as const;

/** Names every segment with its number, so colour is never the only clue. */
export function Legend({ segments, layout = 'row', className }: { segments: Segment[]; layout?: 'row' | 'column'; className?: string }) {
  return (
    <ul className={clsx('text-[0.8125rem]', layout === 'row' ? 'flex flex-wrap gap-x-4 gap-y-1' : 'grid gap-1.5', className)}>
      {segments.map((s) => (
        <li key={s.key} className="flex min-w-0 items-center gap-2">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
          <span className={clsx('min-w-0 text-ink-soft', layout === 'column' ? 'flex-1 leading-snug' : 'truncate')}>{s.label}</span>
          <span className="font-medium tabular-nums">{count(s.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Parts of a whole on one line. Always pair it with a `Legend`, which carries the numbers. */
export function SegmentBar({ segments, className }: { segments: Segment[]; className?: string }) {
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div className={clsx('flex h-2 gap-0.5 overflow-clip rounded-full', !shown.length && 'bg-ink/10', className)} aria-hidden>
      {shown.map((s) => (
        <span key={s.key} className="min-w-1" style={{ flexGrow: s.value, flexBasis: 0, background: s.color }} title={`${s.label}: ${count(s.value)}`} />
      ))}
    </div>
  );
}

const RING_R = 42;
const RING_LEN = 2 * Math.PI * RING_R;

/** Parts of a whole as a ring, with the headline figure in the middle. Pair it with a `Legend`. */
export function RingChart({ segments, label, value, caption, className }: { segments: Segment[]; label: string; value: ReactNode; caption?: string; className?: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  const parts = segments.filter((s) => s.value > 0);
  const gap = parts.length > 1 ? 2 : 0;
  return (
    <div className={clsx('relative size-24 shrink-0 sm:size-28', className)}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={label}>
        {!parts.length && <circle cx="50" cy="50" r={RING_R} fill="none" stroke={REPLY_COLORS.waiting} strokeWidth="10" />}
        {parts.map((s, i) => {
          const before = parts.slice(0, i).reduce((n, p) => n + p.value, 0);
          const len = (s.value / total) * RING_LEN;
          return (
            <circle
              key={s.key}
              cx="50"
              cy="50"
              r={RING_R}
              fill="none"
              stroke={s.color}
              strokeWidth="10"
              strokeDasharray={`${Math.max(len - gap, 1)} ${RING_LEN}`}
              strokeDashoffset={-(before / total) * RING_LEN}
            >
              <title>{`${s.label}: ${count(s.value)}`}</title>
            </circle>
          );
        })}
      </svg>
      <p className="pointer-events-none absolute inset-0 grid place-content-center text-center" aria-hidden>
        <span className="font-display text-xl font-medium leading-none sm:text-2xl">{value}</span>
        {caption && <span className="mt-1 text-xs text-ink-soft">{caption}</span>}
      </p>
    </div>
  );
}

/** A table cell shaded by its share (0–1) of the largest value: one hue, light to dark. Stops at 72% so the ink stays readable in both themes. */
export function ShadeCell({ share, title, children }: { share: number; title: string; children: ReactNode }) {
  const mix = Math.round(4 + Math.min(1, Math.max(0, share)) * 68);
  return (
    <div
      title={title}
      className="grid h-8 place-items-center rounded-[2px] text-xs tabular-nums text-ink"
      style={{ background: `color-mix(in oklab, var(--color-rani) ${mix}%, var(--color-surface))` }}
    >
      {children}
    </div>
  );
}
