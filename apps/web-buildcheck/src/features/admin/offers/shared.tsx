'use client';

import { PRODUCT_CODES } from '@cardai/shared';
import { Mail, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';
import { Chip, Field } from '@/components/ui/field';
import { DateTimePicker } from '@/components/ui/time-picker';
import { shortDate, toDate, Toggle } from '@/features/admin/ui';
import { usePlanName, useProducts } from '@/lib/offers';

export function liveState(o: { active: boolean; startsAt: string | null; endsAt: string | null }): { label: string; tone: 'good' | 'warn' | 'neutral' | 'bad' } {
  const now = Date.now();
  const s = toDate(o.startsAt)?.getTime();
  const e = toDate(o.endsAt)?.getTime();
  if (!o.active) return { label: 'Paused', tone: 'neutral' };
  if (e && e < now) return { label: 'Ended', tone: 'bad' };
  if (s && s > now) return { label: `Starts ${shortDate(o.startsAt)}`, tone: 'warn' };
  return { label: 'Live', tone: 'good' };
}

export function useProductNames() {
  const name = usePlanName();
  return (codes: string[]) => (codes.length ? codes.map(name).join(', ') : 'All products');
}

export function SectionCard({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-[0.9375rem] font-medium">{title}</h2>
          <p className="mt-0.5 text-[0.8125rem] text-ink-soft">{description}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Built-in plans plus admin-made ones that are not deleted. */
export function ProductPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const products = useProducts();
  const all = [...PRODUCT_CODES, ...Object.values(products).filter((p) => p.custom).map((p) => p.code)];
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Applies to</p>
      <div className="flex flex-wrap gap-2">
        <Chip selected={!value.length} onClick={() => onChange([])} className="h-9 text-sm">
          All products
        </Chip>
        {all.map((c) => (
          <Chip key={c} selected={value.includes(c)} onClick={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])} className="h-9 text-sm">
            {products[c]?.name ?? c}
            {products[c]?.disabled && <span className="text-ink-soft"> (off)</span>}
          </Chip>
        ))}
      </div>
    </div>
  );
}

export function DateRange({ start, end, onStart, onEnd, required }: { start: string; end: string; onStart: (v: string) => void; onEnd: (v: string) => void; required?: boolean }) {
  return (
    <div className="grid gap-3">
      <Field label={required ? 'Starts' : 'Starts (optional)'}>{(id) => <DateTimePicker id={id} value={start} onChange={onStart} required={required} clearable={!required} />}</Field>
      <Field label={required ? 'Ends' : 'Ends (optional)'}>{(id) => <DateTimePicker id={id} value={end} onChange={onEnd} required={required} clearable={!required} />}</Field>
    </div>
  );
}

export function RowActions({
  active,
  onToggle,
  onEdit,
  onDelete,
  emailHref,
}: {
  active: boolean;
  onToggle: (v: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Opens a pre-filled offer email for this coupon or sale. */
  emailHref?: string;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <Toggle checked={active} onChange={onToggle} label={active ? 'Pause' : 'Activate'} />
      {emailHref && (
        <Link href={emailHref} aria-label="Email this offer" data-tip="Email this offer" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink">
          <Mail className="size-4" />
        </Link>
      )}
      <button type="button" onClick={onEdit} aria-label="Edit" data-tip="Edit" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink">
        <Pencil className="size-4" />
      </button>
      <button type="button" onClick={onDelete} aria-label="Delete" data-tip="Delete" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-ink-soft transition-colors hover:bg-sindoor/10 hover:text-sindoor">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
