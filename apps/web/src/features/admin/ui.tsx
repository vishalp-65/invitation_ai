'use client';

import { ANALYTICS_RANGES, formatINR, type AnalyticsRange } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { buttonClass } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';

// ---------- Formatting ----------

/** Raw SQL rows come back as "2026-11-15 02:16:49.77+00"; make that a Date everywhere. */
export function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  const d = new Date(v.includes('T') ? v : v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
  return Number.isNaN(d.getTime()) ? null : d;
}

const nf = new Intl.NumberFormat('en-IN');
export const num = (n: number) => nf.format(n);
export const inr = (paise: number) => formatINR(paise);
export const pct = (part: number, whole: number, digits = 1) => (whole > 0 ? `${((part / whole) * 100).toFixed(digits)}%` : '—');

/** A status word from the API (`in_progress`) as people read it (`In progress`). */
export const statusWord = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');

export function compactINR(paise: number) {
  const r = paise / 100;
  if (r >= 1e7) return `₹${(r / 1e7).toFixed(2)} Cr`;
  if (r >= 1e5) return `₹${(r / 1e5).toFixed(2)} L`;
  if (r >= 1e3) return `₹${(r / 1e3).toFixed(1)}k`;
  return `₹${Math.round(r)}`;
}

export function dateTime(v: string | Date | null | undefined) {
  const d = toDate(v);
  return d ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
}

export function shortDate(v: string | Date | null | undefined) {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

export function ago(v: string | Date | null | undefined) {
  const d = toDate(v);
  if (!d) return 'Never';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return shortDate(d);
}

/** Datetime-local input value (local time) <-> ISO string with offset. */
export function toLocalInput(v: string | Date | null | undefined) {
  const d = toDate(v);
  if (!d) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function fromLocalInput(v: string): string | null {
  return v ? new Date(v).toISOString() : null;
}

// ---------- Range (kept in the URL so links and reloads keep it) ----------

export function useRange(): [AnalyticsRange, (r: AnalyticsRange) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = sp.get('range');
  const range = (ANALYTICS_RANGES as readonly string[]).includes(raw ?? '') ? (raw as AnalyticsRange) : '30d';
  return [
    range,
    (r) => {
      const next = new URLSearchParams(sp);
      next.set('range', r);
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
  ];
}

const RANGE_LABEL: Record<AnalyticsRange, string> = { '7d': '7 days', '30d': '30 days', '90d': '90 days', '1y': '1 year' };

/** Minutes → "42 min" / "3 h 5 min". */
export function duration(minutes: number) {
  if (!minutes) return '0 min';
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  if (minutes < 60) return `${minutes < 10 ? minutes.toFixed(1).replace(/\.0$/, '') : Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${num(h)} h ${m} min` : `${num(h)} h`;
}

/** Downloads an admin CSV through the authenticated API (refreshes the session if needed). */
export async function downloadCsv(path: string, filename: string) {
  const res = await apiFetch(path);
  if (!res.ok) throw new Error('Export failed');
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RangePicker() {
  const [range, setRange] = useRange();
  return <Segmented value={range} onChange={setRange} options={ANALYTICS_RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] }))} label="Date range" />;
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string; count?: number }>; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full shrink-0 overflow-x-auto rounded-[var(--radius-control)] border border-ink/10 bg-surface p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className="whitespace-nowrap rounded-[6px] px-3 py-1.5 text-[0.8125rem] text-ink-soft transition-colors duration-200 hover:text-ink aria-checked:bg-primary/12 aria-checked:font-medium aria-checked:text-primary"
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs opacity-60">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------- Layout pieces ----------

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <span className="kicker mb-5">Admin</span>
        <h1 className="page-title">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, action, children, className, pad = true }: { title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={clsx('overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
          <div className="min-w-0 flex-1 basis-64">
            {title && <h2 className="text-base font-medium">{title}</h2>}
            {description && <p className="mt-0.5 text-[0.8125rem] text-ink-soft">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={clsx(pad && 'p-5')}>{children}</div>
    </section>
  );
}

export function Delta({ now, before, invert }: { now: number; before: number; invert?: boolean }) {
  if (!before && !now) return <span className="text-xs text-ink-soft">No data yet</span>;
  if (!before) return <span className="text-xs text-ink-soft">New this period</span>;
  const change = ((now - before) / before) * 100;
  const flat = Math.abs(change) < 0.5;
  const good = invert ? change < 0 : change > 0;
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={clsx('inline-flex items-center gap-0.5 text-xs', flat ? 'text-ink-soft' : good ? 'text-leaf' : 'text-sindoor')}>
      <Icon className="size-3" aria-hidden />
      {flat ? 'No change' : `${Math.abs(change).toFixed(0)}%`}
      <span className="text-ink-soft">&nbsp;vs prev.</span>
    </span>
  );
}

export { StatCard } from '@/components/ui/stats';
export { Badge } from '@/components/ui/field';

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-ink/15 px-6 py-12 text-center">
      {icon && <div className="mb-2 grid size-10 place-items-center rounded-full bg-primary/12 text-primary [&_svg]:size-[1.1rem]">{icon}</div>}
      <p className="text-[0.9375rem]">{title}</p>
      {children && <div className="max-w-sm text-sm text-ink-soft">{children}</div>}
    </div>
  );
}

export { Skeleton } from '@/components/ui/skeletons';

/** Table that scrolls sideways on phones instead of squashing. Short tables (up to 4 columns) fit half-width cards. */
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={clsx('thin-scroll overflow-x-auto', className)}>
      <table className={clsx('w-full border-collapse text-left text-sm', head.length > 4 ? 'min-w-[560px]' : head.length === 4 && 'min-w-[400px]')}>
        <thead>
          <tr className="border-b border-ink/10 bg-ink/[0.02] text-xs text-ink-soft">
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-3 py-2.5 font-normal first:pl-5 last:pr-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:transition-colors [&>tr:hover]:bg-ink/[0.02] [&>tr]:border-b [&>tr]:border-ink/10 [&>tr:last-child]:border-0 [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5">{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-ink/10 px-5 py-3 text-sm">
      <span className="text-xs text-ink-soft">
        {num((page - 1) * pageSize + 1)}–{num(Math.min(page * pageSize, total))} of {num(total)}
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={buttonClass('line', 'xs')}>
          Previous
        </button>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={buttonClass('line', 'xs')}>
          Next
        </button>
      </div>
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-ink/15 transition-colors duration-200 aria-checked:bg-primary disabled:opacity-50"
    >
      <span className={clsx('absolute left-0.5 size-4 rounded-full bg-ivory transition-transform duration-200 ease-[var(--ease-out-quint)]', checked && 'translate-x-4')} />
    </button>
  );
}

export const EVENT_LABELS: Record<string, string> = {
  page_view: 'Viewed a page',
  signup_start: 'Opened sign-in',
  otp_requested: 'Requested email code',
  signup: 'Signed up',
  login: 'Signed in',
  template_view: 'Viewed a template',
  template_select: 'Picked a template',
  event_created: 'Created an invitation',
  details_reused: 'Skipped details (already saved)',
  design_changed: 'Changed an invitation’s design',
  editor_open: 'Opened the editor',
  render_download: 'Downloaded a card / video',
  site_published: 'Published a website',
  upgrade_view: 'Opened the upgrade plans',
  checkout_start: 'Started checkout',
  checkout_dismissed: 'Closed the payment window',
  checkout_error: 'Checkout failed',
  coupon_applied: 'Applied a coupon',
  purchase: 'Paid',
  share: 'Shared an invitation',
  review_link: 'Sent the family review link',
  review_reply: 'Family replied to a review',
  upgrade_nudge: 'Tapped an upgrade prompt',
};

/** Sticky action bar for multi-select. */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
      <div className="flex max-w-full flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-ink/20 bg-surface px-4 py-2.5">
        <span className="mr-2 text-xs">{count} selected</span>
        {children}
        <button type="button" onClick={onClear} className="ml-1 text-xs text-ink-soft underline-offset-4 hover:underline">
          Clear
        </button>
      </div>
    </div>
  );
}
