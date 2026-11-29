'use client';

import { ANNOUNCEMENT_TONES, CREDIT_FEATURES, FEATURE_LABELS, FEATURES, PRODUCT_CODES, type Feature, type PlanPlacement, type PricedProduct } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Copy, Download, Mail, Megaphone, Pencil, Percent, Plus, Sparkles, Tag, Ticket, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Chip, Field, Input, Select, Textarea } from '@/components/ui/field';
import { DateTimePicker } from '@/components/ui/time-picker';
import { ago, Badge, BulkBar, compactINR, Empty, fromLocalInput, inr, num, PageHeader, Segmented, shortDate, Skeleton, Table, toDate, toLocalInput, Toggle } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import { usePlanName, useProducts } from '@/lib/offers';
import { confirmDialog } from '@/components/ui/confirm';

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  kind: 'percent' | 'flat';
  value: number;
  productCodes: string[];
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
  firstOrderOnly: boolean;
  minAmountPaise: number | null;
  stats: { redemptions: number; customers: number; revenuePaise: number; discountPaise: number; lastUsedAt: string | null };
}
interface Sale {
  id: string;
  name: string;
  percentOff: number;
  productCodes: string[];
  startsAt: string;
  endsAt: string;
  active: boolean;
}
interface Banner {
  id: string;
  message: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  tone: (typeof ANNOUNCEMENT_TONES)[number];
  audience: 'all' | 'landing' | 'app';
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
}
type PriceRow = PricedProduct & {
  /** null for admin-made plans (nothing in code to reset to). */
  defaults: { name: string; description: string; pricePaise: number; mrpPaise: number | null; highlight: boolean } | null;
  override: { pricePaise: number | null; mrpPaise: number | null; name: string | null; description: string | null; highlight: boolean | null; disabled: boolean } | null;
  stats: { orders: number; revenuePaise: number; orders30: number };
};

type Tab = 'plans' | 'coupons' | 'sales' | 'banners';

function liveState(o: { active: boolean; startsAt: string | null; endsAt: string | null }): { label: string; tone: 'good' | 'warn' | 'neutral' | 'bad' } {
  const now = Date.now();
  const s = toDate(o.startsAt)?.getTime();
  const e = toDate(o.endsAt)?.getTime();
  if (!o.active) return { label: 'Paused', tone: 'neutral' };
  if (e && e < now) return { label: 'Ended', tone: 'bad' };
  if (s && s > now) return { label: `Starts ${shortDate(o.startsAt)}`, tone: 'warn' };
  return { label: 'Live', tone: 'good' };
}

function useProductNames() {
  const name = usePlanName();
  return (codes: string[]) => (codes.length ? codes.map(name).join(', ') : 'All products');
}

async function call<T>(p: Promise<T>, ok: string) {
  try {
    const r = await p;
    toast.success(ok);
    return r;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong');
    throw e;
  }
}

export default function AdminOffersPage() {
  const [tab, setTab] = useState<Tab>('plans');
  return (
    <>
      <PageHeader title="Plans & offers" description="Edit plans (price, wording, on or off sale), launch coupon codes and sitewide sales, and schedule banners. Changes go live within a minute." />
      <div className="mb-5">
        <Segmented
          value={tab}
          onChange={setTab}
          label="Offer type"
          options={[
            { value: 'plans', label: 'Plans' },
            { value: 'coupons', label: 'Coupon codes' },
            { value: 'sales', label: 'Sitewide sales' },
            { value: 'banners', label: 'Banners' },
          ]}
        />
      </div>
      {tab === 'coupons' && <Coupons />}
      {tab === 'sales' && <Sales />}
      {tab === 'banners' && <Banners />}
      {tab === 'plans' && <Plans />}
    </>
  );
}

function SectionCard({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border border-ink/10 bg-ink/[0.015]">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
        <div>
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
function ProductPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const products = useProducts();
  const all = [...PRODUCT_CODES, ...Object.values(products).filter((p) => p.custom).map((p) => p.code)];
  return (
    <div>
      <p className="mb-2 text-[0.95rem] font-medium">Applies to</p>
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

function DateRange({ start, end, onStart, onEnd, required }: { start: string; end: string; onStart: (v: string) => void; onEnd: (v: string) => void; required?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={required ? 'Starts' : 'Starts (optional)'}>{(id) => <DateTimePicker id={id} value={start} onChange={onStart} required={required} clearable={!required} />}</Field>
      <Field label={required ? 'Ends' : 'Ends (optional)'}>{(id) => <DateTimePicker id={id} value={end} onChange={onEnd} required={required} clearable={!required} />}</Field>
    </div>
  );
}

// ---------------- Coupons ----------------

function Coupons() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => api<Coupon[]>('/admin/coupons') });
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null);
  const [bulk, setBulk] = useState(false);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const productNames = useProductNames();
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] });
  const rows = (data ?? []).filter((c) => !q || c.code.includes(q.toUpperCase()) || c.description?.toLowerCase().includes(q.toLowerCase()));
  const totals = (data ?? []).reduce((t, c) => ({ uses: t.uses + c.stats.redemptions, revenue: t.revenue + c.stats.revenuePaise, discount: t.discount + c.stats.discountPaise }), { uses: 0, revenue: 0, discount: 0 });

  async function bulkAction(action: 'pause' | 'activate' | 'delete') {
    const ids = [...picked];
    if (action === 'delete' && !(await confirmDialog(`Delete ${ids.length} coupon(s)? Paid orders keep their discount.`))) return;
    await call(api('/admin/coupons/bulk-action', { method: 'POST', json: { ids, action } }), `${ids.length} coupon(s) ${action === 'delete' ? 'deleted' : action === 'pause' ? 'paused' : 'activated'}`).catch(() => undefined);
    setPicked(new Set());
    void refresh();
  }

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <SectionCard
      title="Coupon codes"
      description={`Customers type the code at checkout; coupons stack on a running sale. All time: ${num(totals.uses)} uses, ${inr(totals.revenue)} revenue, ${inr(totals.discount)} given away.`}
      action={
        <div className="flex flex-wrap gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a code" aria-label="Find a coupon" className="h-9 w-40" />
          <Button size="sm" variant="line" onClick={() => setBulk(true)}>
            <Sparkles className="size-4" /> Generate codes
          </Button>
          <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New coupon
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="px-5 pb-5">
          <Empty icon={<Ticket className="size-6" />} title="No coupons yet">
            Create one like DIWALI20 for 20% off, or FLAT100 for ₹100 off. Use Generate codes for single-use partner or influencer codes.
          </Empty>
        </div>
      ) : (
        <Table
          head={[
            <input
              key="all"
              type="checkbox"
              aria-label="Select all"
              className="size-4 accent-[var(--color-ink)]"
              checked={rows.length > 0 && rows.every((c) => picked.has(c.id))}
              onChange={(e) => setPicked(e.target.checked ? new Set(rows.map((c) => c.id)) : new Set())}
            />,
            'Code',
            'Discount',
            'Products',
            'Used',
            'Revenue',
            'Given away',
            'Valid',
            'Status',
            '',
          ]}
        >
          {rows.slice(0, 300).map((c) => {
            const st = liveState(c);
            const exhausted = c.maxUses != null && c.usedCount >= c.maxUses;
            return (
              <tr key={c.id}>
                <td className="w-8">
                  <input type="checkbox" aria-label={`Select ${c.code}`} className="size-4 accent-[var(--color-ink)]" checked={picked.has(c.id)} onChange={() => toggle(c.id)} />
                </td>
                <td>
                  <p className="font-mono font-medium tracking-wide">{c.code}</p>
                  {c.description && <p className="max-w-48 truncate text-xs text-ink-soft">{c.description}</p>}
                </td>
                <td className="whitespace-nowrap font-medium">
                  {c.kind === 'percent' ? `${c.value}% off` : `${inr(c.value)} off`}
                  {(c.firstOrderOnly || c.minAmountPaise) && (
                    <span className="block text-xs font-normal text-ink-soft">
                      {[c.firstOrderOnly && 'First purchase', c.minAmountPaise && `Min ${inr(c.minAmountPaise)}`].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </td>
                <td className="max-w-40 truncate text-ink-soft" title={productNames(c.productCodes)}>
                  {productNames(c.productCodes)}
                </td>
                <td className="whitespace-nowrap tabular-nums" title={c.stats.lastUsedAt ? `Last used ${ago(c.stats.lastUsedAt)}` : 'Never used'}>
                  {num(c.stats.redemptions)}
                  {c.maxUses ? ` / ${num(c.maxUses)}` : ''}
                  {c.stats.customers > 0 && <span className="block text-xs text-ink-soft">{num(c.stats.customers)} people</span>}
                </td>
                <td className="whitespace-nowrap tabular-nums">{c.stats.revenuePaise ? compactINR(c.stats.revenuePaise) : '—'}</td>
                <td className="whitespace-nowrap tabular-nums text-ink-soft">{c.stats.discountPaise ? compactINR(c.stats.discountPaise) : '—'}</td>
                <td className="whitespace-nowrap text-ink-soft">{c.endsAt ? `Until ${shortDate(c.endsAt)}` : 'No end date'}</td>
                <td>
                  <Badge tone={exhausted ? 'neutral' : st.tone}>{exhausted ? 'Used up' : st.label}</Badge>
                </td>
                <td>
                  <RowActions
                    active={c.active}
                    onToggle={(active) => void call(api(`/admin/coupons/${c.id}`, { method: 'PUT', json: couponBody({ ...c, active }) }), active ? 'Coupon activated' : 'Coupon paused').then(refresh)}
                    onEdit={() => setEditing(c)}
                    onDelete={async () => (await confirmDialog(`Delete coupon ${c.code}?`)) && void call(api(`/admin/coupons/${c.id}`, { method: 'DELETE' }), 'Coupon deleted').then(refresh)}
                    emailHref={c.active ? `/admin/emails?coupon=${encodeURIComponent(c.code)}` : undefined}
                  />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {rows.length > 300 && <p className="border-t border-ink/10 px-5 py-3 text-xs text-ink-soft">Showing 300 of {num(rows.length)}. Search to narrow down.</p>}
      {picked.size > 0 && (
        <BulkBar count={picked.size} onClear={() => setPicked(new Set())}>
          <Button size="sm" variant="line" onClick={() => void bulkAction('activate')}>
            Activate
          </Button>
          <Button size="sm" variant="line" onClick={() => void bulkAction('pause')}>
            Pause
          </Button>
          <Button size="sm" variant="danger" onClick={() => void bulkAction('delete')}>
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </BulkBar>
      )}
      {editing && <CouponDialog coupon={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      {bulk && <BulkCouponDialog onClose={() => setBulk(false)} onSaved={refresh} />}
    </SectionCard>
  );
}

/** Generates many unique single-use codes (PREFIX-XXXXXX) and hands them back for download. */
function BulkCouponDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [prefix, setPrefix] = useState('');
  const [count, setCount] = useState('50');
  const [kind, setKind] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState('20');
  const [uses, setUses] = useState('1');
  const [products, setProducts] = useState<string[]>([]);
  const [end, setEnd] = useState('');
  const [firstOnly, setFirstOnly] = useState(false);
  const [minAmount, setMinAmount] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const v = Number(value);
      const r = await call(
        api<{ codes: string[] }>('/admin/coupons/bulk', {
          method: 'POST',
          json: {
            prefix,
            count: Number(count),
            kind,
            value: kind === 'flat' ? Math.round(v * 100) : Math.round(v),
            productCodes: products,
            endsAt: fromLocalInput(end),
            maxUses: Number(uses) || 1,
            description: description.trim() || null,
            firstOrderOnly: firstOnly,
            minAmountPaise: minAmount ? Math.round(Number(minAmount) * 100) : null,
          },
        }),
        `${count} codes created`,
      );
      setCodes(r.codes);
      onSaved();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`code\r\n${codes!.join('\r\n')}\r\n`], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `${prefix}-codes.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (codes)
    return (
      <Dialog open onClose={onClose} title={`${codes.length} codes ready`}>
        <Textarea readOnly rows={8} value={codes.join('\n')} className="font-mono text-xs" aria-label="Generated codes" />
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="line" onClick={() => void navigator.clipboard.writeText(codes.join('\n')).then(() => toast.success('Copied'))}>
            <Copy className="size-4" /> Copy
          </Button>
          <Button size="sm" variant="solid" onClick={download}>
            <Download className="size-4" /> Download CSV
          </Button>
        </div>
      </Dialog>
    );

  return (
    <Dialog open onClose={onClose} title="Generate coupon codes">
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prefix" hint="e.g. DIWALI → DIWALI-7KQ2M9">
            {(id, d) => <Input id={id} aria-describedby={d} value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} required minLength={2} maxLength={12} className="font-mono uppercase" />}
          </Field>
          <Field label="How many">{(id) => <Input id={id} type="number" min={1} max={500} value={count} onChange={(e) => setCount(e.target.value)} required />}</Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Type">
            {(id) => (
              <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as 'percent' | 'flat')}>
                <option value="percent">% off</option>
                <option value="flat">₹ off</option>
              </Select>
            )}
          </Field>
          <Field label={kind === 'percent' ? 'Percent' : 'Rupees'}>
            {(id) => <Input id={id} type="number" min={1} max={kind === 'percent' ? 90 : 100000} value={value} onChange={(e) => setValue(e.target.value)} required />}
          </Field>
          <Field label="Uses per code">{(id) => <Input id={id} type="number" min={1} max={1000} value={uses} onChange={(e) => setUses(e.target.value)} />}</Field>
        </div>
        <ProductPicker value={products} onChange={setProducts} />
        <CouponRules firstOnly={firstOnly} onFirstOnly={setFirstOnly} minAmount={minAmount} onMinAmount={setMinAmount} />
        <Field label="Ends (optional)">{(id) => <DateTimePicker id={id} value={end} onChange={setEnd} clearable />}</Field>
        <Field label="Note (optional)" hint="Shown to the customer when the code is applied">
          {(id, d) => <Input id={id} aria-describedby={d} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            Generate
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function couponBody(c: Omit<Coupon, 'id' | 'usedCount' | 'stats'>) {
  return {
    code: c.code,
    description: c.description || null,
    kind: c.kind,
    value: c.value,
    productCodes: c.productCodes,
    startsAt: c.startsAt ? toDate(c.startsAt)!.toISOString() : null,
    endsAt: c.endsAt ? toDate(c.endsAt)!.toISOString() : null,
    maxUses: c.maxUses,
    perUserLimit: c.perUserLimit,
    active: c.active,
    firstOrderOnly: c.firstOrderOnly,
    minAmountPaise: c.minAmountPaise,
  };
}

function CouponRules({ firstOnly, onFirstOnly, minAmount, onMinAmount }: { firstOnly: boolean; onFirstOnly: (v: boolean) => void; minAmount: string; onMinAmount: (v: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex items-center justify-between gap-3 border border-ink/10 px-3 py-2 text-sm">
        <span>
          New customers only
          <span className="block text-xs text-ink-soft">Works only on a first purchase</span>
        </span>
        <Toggle checked={firstOnly} onChange={onFirstOnly} label="New customers only" />
      </label>
      <Field label="Minimum price (₹, optional)" hint="Plan price must be at least this">
        {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} step={1} value={minAmount} onChange={(e) => onMinAmount(e.target.value)} />}
      </Field>
    </div>
  );
}

function CouponDialog({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(coupon?.code ?? '');
  const [description, setDescription] = useState(coupon?.description ?? '');
  const [kind, setKind] = useState<'percent' | 'flat'>(coupon?.kind ?? 'percent');
  const [value, setValue] = useState(coupon ? String(coupon.kind === 'flat' ? coupon.value / 100 : coupon.value) : '20');
  const [products, setProducts] = useState<string[]>(coupon?.productCodes ?? []);
  const [firstOnly, setFirstOnly] = useState(coupon?.firstOrderOnly ?? false);
  const [minAmount, setMinAmount] = useState(coupon?.minAmountPaise ? String(coupon.minAmountPaise / 100) : '');
  const [start, setStart] = useState(toLocalInput(coupon?.startsAt));
  const [end, setEnd] = useState(toLocalInput(coupon?.endsAt));
  const [maxUses, setMaxUses] = useState(coupon?.maxUses ? String(coupon.maxUses) : '');
  const [perUser, setPerUser] = useState(String(coupon?.perUserLimit ?? 1));
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(value);
    const body = {
      code: code.trim().toUpperCase(),
      description: description.trim() || null,
      kind,
      value: kind === 'flat' ? Math.round(v * 100) : Math.round(v),
      productCodes: products,
      startsAt: fromLocalInput(start),
      endsAt: fromLocalInput(end),
      maxUses: maxUses ? Number(maxUses) : null,
      perUserLimit: Number(perUser) || 1,
      active: coupon?.active ?? true,
      firstOrderOnly: firstOnly,
      minAmountPaise: minAmount ? Math.round(Number(minAmount) * 100) : null,
    };
    setBusy(true);
    try {
      await call(api(coupon ? `/admin/coupons/${coupon.id}` : '/admin/coupons', { method: coupon ? 'PUT' : 'POST', json: body }), coupon ? 'Coupon saved' : `Coupon ${body.code} is live`);
      onSaved();
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={coupon ? `Edit ${coupon.code}` : 'New coupon'}>
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <Field label="Code" hint="What customers type, e.g. DIWALI20">
          {(id, d) => <Input id={id} aria-describedby={d} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} required minLength={3} maxLength={24} className="font-mono uppercase tracking-wide" />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            {(id) => (
              <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as 'percent' | 'flat')}>
                <option value="percent">% off</option>
                <option value="flat">₹ off</option>
              </Select>
            )}
          </Field>
          <Field label={kind === 'percent' ? 'Percent off' : 'Rupees off'}>
            {(id) => <Input id={id} type="number" min={1} max={kind === 'percent' ? 90 : 100000} step={1} value={value} onChange={(e) => setValue(e.target.value)} required />}
          </Field>
        </div>
        <ProductPicker value={products} onChange={setProducts} />
        <CouponRules firstOnly={firstOnly} onFirstOnly={setFirstOnly} minAmount={minAmount} onMinAmount={setMinAmount} />
        <DateRange start={start} end={end} onStart={setStart} onEnd={setEnd} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Total uses (optional)" hint="Blank = unlimited">
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />}
          </Field>
          <Field label="Uses per customer">{(id) => <Input id={id} type="number" min={1} max={100} value={perUser} onChange={(e) => setPerUser(e.target.value)} />}</Field>
        </div>
        <Field label="Note (optional)" hint="Shown to the customer when the code is applied">
          {(id, d) => <Input id={id} aria-describedby={d} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            {coupon ? 'Save' : 'Create coupon'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------------- Sales ----------------

function Sales() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'sales'], queryFn: () => api<Sale[]>('/admin/sales') });
  const [editing, setEditing] = useState<Sale | 'new' | null>(null);
  const productNames = useProductNames();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'sales'] });
    void qc.invalidateQueries({ queryKey: ['offers'] });
  };
  const body = (s: Sale) => ({ name: s.name, percentOff: s.percentOff, productCodes: s.productCodes, startsAt: toDate(s.startsAt)!.toISOString(), endsAt: toDate(s.endsAt)!.toISOString(), active: s.active });

  return (
    <SectionCard
      title="Sitewide sales"
      description="Automatic % off for a date range, shown with a strike-through price on pricing and checkout. If two overlap, the bigger discount wins."
      action={
        <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> New sale
        </Button>
      }
    >
      {isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="px-5 pb-5">
          <Empty icon={<Percent className="size-6" />} title="No sales yet">
            Plan one for Diwali, the wedding season or Valentine’s week.
          </Empty>
        </div>
      ) : (
        <Table head={['Sale', 'Discount', 'Products', 'Runs', 'Status', '']}>
          {data.map((s) => {
            const st = liveState(s);
            return (
              <tr key={s.id}>
                <td className="font-medium">{s.name}</td>
                <td className="font-medium">{s.percentOff}% off</td>
                <td className="max-w-48 truncate text-ink-soft">{productNames(s.productCodes)}</td>
                <td className="whitespace-nowrap text-ink-soft">
                  {shortDate(s.startsAt)} → {shortDate(s.endsAt)}
                </td>
                <td>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </td>
                <td>
                  <RowActions
                    active={s.active}
                    onToggle={(active) => void call(api(`/admin/sales/${s.id}`, { method: 'PUT', json: body({ ...s, active }) }), active ? 'Sale activated' : 'Sale paused').then(refresh)}
                    onEdit={() => setEditing(s)}
                    onDelete={async () => (await confirmDialog(`Delete “${s.name}”?`)) && void call(api(`/admin/sales/${s.id}`, { method: 'DELETE' }), 'Sale deleted').then(refresh)}
                    emailHref={s.active ? `/admin/emails?sale=${s.id}` : undefined}
                  />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {editing && <SaleDialog sale={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </SectionCard>
  );
}

function SaleDialog({ sale, onClose, onSaved }: { sale: Sale | null; onClose: () => void; onSaved: () => void }) {
  const now = new Date();
  const [name, setName] = useState(sale?.name ?? '');
  const [percent, setPercent] = useState(String(sale?.percentOff ?? 20));
  const [products, setProducts] = useState<string[]>(sale?.productCodes ?? []);
  const [start, setStart] = useState(toLocalInput(sale?.startsAt ?? now));
  const [end, setEnd] = useState(toLocalInput(sale?.endsAt ?? new Date(now.getTime() + 7 * 86400_000)));
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await call(
        api(sale ? `/admin/sales/${sale.id}` : '/admin/sales', {
          method: sale ? 'PUT' : 'POST',
          json: { name: name.trim(), percentOff: Number(percent), productCodes: products, startsAt: fromLocalInput(start), endsAt: fromLocalInput(end), active: sale?.active ?? true },
        }),
        sale ? 'Sale saved' : 'Sale scheduled',
      );
      onSaved();
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={sale ? 'Edit sale' : 'New sitewide sale'}>
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <Field label="Name" hint="Shown to customers, e.g. “Diwali sale”">
          {(id, d) => <Input id={id} aria-describedby={d} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />}
        </Field>
        <Field label="Percent off">{(id) => <Input id={id} type="number" min={1} max={90} value={percent} onChange={(e) => setPercent(e.target.value)} required />}</Field>
        <ProductPicker value={products} onChange={setProducts} />
        <DateRange start={start} end={end} onStart={setStart} onEnd={setEnd} required />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            {sale ? 'Save' : 'Schedule sale'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------------- Banners ----------------

const TONE_CLASS = { marigold: 'bg-marigold text-[#1a1300]', indigo: 'bg-[#1e2250] text-white', sindoor: 'bg-[#b5121b] text-white' } as const;

function Banners() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'announcements'], queryFn: () => api<Banner[]>('/admin/announcements') });
  const [editing, setEditing] = useState<Banner | 'new' | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    void qc.invalidateQueries({ queryKey: ['offers'] });
  };
  const body = (b: Banner) => ({ ...b, id: undefined, startsAt: b.startsAt ? toDate(b.startsAt)!.toISOString() : null, endsAt: b.endsAt ? toDate(b.endsAt)!.toISOString() : null });

  return (
    <SectionCard
      title="Announcement banners"
      description="A strip across the top of the site. Visitors can close it; the newest live banner shows first."
      action={
        <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> New banner
        </Button>
      }
    >
      {isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="px-5 pb-5">
          <Empty icon={<Megaphone className="size-6" />} title="No banners yet">
            Announce a sale, a new template collection or a festival offer.
          </Empty>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 px-5 pb-5">
          {data.map((b) => {
            const st = liveState(b);
            return (
              <li key={b.id} className="overflow-hidden border border-ink/10">
                <div className={clsx('px-4 py-2 text-center text-sm font-medium', TONE_CLASS[b.tone])}>
                  {b.message} {b.ctaLabel && <span className="underline underline-offset-4">{b.ctaLabel}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                  <Badge tone={st.tone}>{st.label}</Badge>
                  <span className="text-ink-soft">{b.audience === 'all' ? 'Whole site' : b.audience === 'landing' ? 'Home page only' : 'App pages only'}</span>
                  {b.endsAt && <span className="text-ink-soft">· until {shortDate(b.endsAt)}</span>}
                  <span className="flex-1" />
                  <RowActions
                    active={b.active}
                    onToggle={(active) => void call(api(`/admin/announcements/${b.id}`, { method: 'PUT', json: body({ ...b, active }) }), active ? 'Banner on' : 'Banner off').then(refresh)}
                    onEdit={() => setEditing(b)}
                    onDelete={async () => (await confirmDialog('Delete this banner?')) && void call(api(`/admin/announcements/${b.id}`, { method: 'DELETE' }), 'Banner deleted').then(refresh)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <BannerDialog banner={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </SectionCard>
  );
}

function BannerDialog({ banner, onClose, onSaved }: { banner: Banner | null; onClose: () => void; onSaved: () => void }) {
  const [message, setMessage] = useState(banner?.message ?? '');
  const [ctaLabel, setCtaLabel] = useState(banner?.ctaLabel ?? '');
  const [ctaUrl, setCtaUrl] = useState(banner?.ctaUrl ?? '/pricing');
  const [tone, setTone] = useState<Banner['tone']>(banner?.tone ?? 'marigold');
  const [audience, setAudience] = useState<Banner['audience']>(banner?.audience ?? 'all');
  const [start, setStart] = useState(toLocalInput(banner?.startsAt));
  const [end, setEnd] = useState(toLocalInput(banner?.endsAt));
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await call(
        api(banner ? `/admin/announcements/${banner.id}` : '/admin/announcements', {
          method: banner ? 'PUT' : 'POST',
          json: {
            message: message.trim(),
            ctaLabel: ctaLabel.trim() || null,
            ctaUrl: ctaLabel.trim() && ctaUrl.trim() ? ctaUrl.trim() : null,
            tone,
            audience,
            startsAt: fromLocalInput(start),
            endsAt: fromLocalInput(end),
            active: banner?.active ?? true,
          },
        }),
        banner ? 'Banner saved' : 'Banner published',
      );
      onSaved();
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={banner ? 'Edit banner' : 'New banner'}>
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <div className={clsx('px-4 py-2 text-center text-sm', TONE_CLASS[tone])}>
          {message || 'Your message appears here'} {ctaLabel && <span className="underline underline-offset-4">{ctaLabel}</span>}
        </div>
        <Field label="Message">{(id) => <Input id={id} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={160} placeholder="Diwali sale: 25% off every video invite" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Button text (optional)">{(id) => <Input id={id} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={30} placeholder="See offer" />}</Field>
          <Field label="Button link" hint="/pricing or https://…">
            {(id, d) => <Input id={id} aria-describedby={d} value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} maxLength={300} />}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Colour">
            {(id) => (
              <Select id={id} value={tone} onChange={(e) => setTone(e.target.value as Banner['tone'])}>
                <option value="marigold">Marigold</option>
                <option value="indigo">Indigo</option>
                <option value="sindoor">Sindoor red</option>
              </Select>
            )}
          </Field>
          <Field label="Show on">
            {(id) => (
              <Select id={id} value={audience} onChange={(e) => setAudience(e.target.value as Banner['audience'])}>
                <option value="all">Whole site</option>
                <option value="landing">Home page only</option>
                <option value="app">App pages only</option>
              </Select>
            )}
          </Field>
        </div>
        <DateRange start={start} end={end} onStart={setStart} onEnd={setEnd} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            {banner ? 'Save' : 'Publish banner'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------------- Plans ----------------

function Plans() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'prices'], queryFn: () => api<PriceRow[]>('/admin/prices') });
  const [editing, setEditing] = useState<PriceRow | null>(null);
  const [building, setBuilding] = useState<PriceRow | 'new' | null>(null);
  const [view, setView] = useState<'all' | 'custom' | 'builtin' | 'off'>('all');
  const saved = (rows: PriceRow[]) => {
    qc.setQueryData(['admin', 'prices'], rows);
    void qc.invalidateQueries({ queryKey: ['offers'] });
  };

  async function setOnSale(p: PriceRow, onSale: boolean) {
    if (!onSale && !(await confirmDialog(`Take ${p.name} off sale? It disappears from pricing and checkout. People who already bought it keep it.`))) return;
    const req = p.custom
      ? api<PriceRow[]>(`/admin/plans/${p.code}`, { method: 'PUT', json: { ...customBody(p), active: onSale } })
      : api<PriceRow[]>(`/admin/prices/${p.code}`, { method: 'PUT', json: { ...planBody(p), disabled: !onSale } });
    const rows = await call(req, onSale ? `${p.name} is on sale again` : `${p.name} taken off sale`).catch(() => null);
    if (rows) saved(rows);
  }

  async function remove(p: PriceRow) {
    const sold = p.stats.orders > 0;
    const ok = await confirmDialog(
      sold
        ? `Delete ${p.name}? It has ${num(p.stats.orders)} paid order(s): those buyers keep everything, and the plan is archived (hidden everywhere) instead of erased.`
        : `Delete ${p.name}? It has never sold, so it is removed for good.`,
    );
    if (!ok) return;
    const rows = await call(api<PriceRow[]>(`/admin/plans/${p.code}`, { method: 'DELETE' }), `${p.name} deleted`).catch(() => null);
    if (rows) saved(rows);
  }

  const rows = (data ?? []).filter((p) => (view === 'custom' ? p.custom : view === 'builtin' ? !p.custom : view === 'off' ? p.disabled : true));
  const live = (data ?? []).filter((p) => !p.disabled).length;

  return (
    <SectionCard
      title="Plans"
      description={`Every plan customers can buy: ${num(live)} on sale of ${num(data?.length ?? 0)}. Make new plans from any mix of features; built-in plans can be edited or taken off sale. Paid orders always keep what they bought.`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={view}
            onChange={setView}
            label="Show plans"
            options={[
              { value: 'all', label: 'All' },
              { value: 'custom', label: 'Made here' },
              { value: 'builtin', label: 'Built-in' },
              { value: 'off', label: 'Off sale' },
            ]}
          />
          <Button size="sm" variant="solid" onClick={() => setBuilding('new')}>
            <Plus className="size-4" /> New plan
          </Button>
        </div>
      }
    >
      {isLoading || !data ? (
        <Skeleton className="m-5 h-48" />
      ) : !rows.length ? (
        <div className="px-5 pb-5">
          <Empty icon={<Tag className="size-6" />} title={view === 'custom' ? 'No plans made here yet' : 'Nothing to show'}>
            Use New plan to bundle features (for example a Wedding Season Pack with the card, video and Site Royale) at your own price.
          </Empty>
        </div>
      ) : (
        <Table head={['Plan', 'Includes', 'Price', 'MRP', 'With current sale', 'Sold', 'For sale', '']}>
          {rows.map((p) => {
            const edited = !p.custom && p.override && (p.override.pricePaise != null || p.override.mrpPaise != null || p.override.name || p.override.description || p.override.highlight != null);
            return (
              <tr key={p.code} className={clsx(p.disabled && 'opacity-60')}>
                <td className="max-w-64">
                  <p className="flex flex-wrap items-center gap-1.5 font-medium">
                    {p.name}
                    {p.custom && <Badge tone="info">Made here</Badge>}
                    {p.placement === 'addon' && <Badge>Add-on</Badge>}
                    {p.highlight && <Badge tone="good">Most popular</Badge>}
                    {edited && <Badge>Edited</Badge>}
                  </p>
                  <p className="truncate text-xs text-ink-soft" title={p.description}>
                    {p.description}
                  </p>
                </td>
                <td className="max-w-56 text-xs text-ink-soft">
                  <span className="line-clamp-2" title={p.features.map((f) => FEATURE_LABELS[f]).join(', ')}>
                    {p.features.map((f) => `${FEATURE_LABELS[f].split(' (')[0]}${p.credits?.[f] ? ` ×${p.credits[f]}` : ''}`).join(' · ')}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  <span className="font-medium tabular-nums">{inr(p.basePricePaise)}</span>
                  {p.defaults && p.override?.pricePaise != null && <span className="block text-xs text-ink-soft">was {inr(p.defaults.pricePaise)}</span>}
                </td>
                <td className="whitespace-nowrap tabular-nums text-ink-soft">{p.custom ? (p.mrpPaise && !p.sale ? inr(p.mrpPaise) : '—') : (p.override?.mrpPaise ?? p.defaults?.mrpPaise) ? inr((p.override?.mrpPaise ?? p.defaults?.mrpPaise)!) : '—'}</td>
                <td className="whitespace-nowrap">{p.sale ? <span className="font-medium text-leaf">{inr(p.pricePaise)} · {p.sale.percentOff}% off</span> : <span className="text-ink-soft">No sale</span>}</td>
                <td className="whitespace-nowrap tabular-nums">
                  {num(p.stats.orders)}
                  <span className="block text-xs text-ink-soft">
                    {compactINR(p.stats.revenuePaise)} · {num(p.stats.orders30)} in 30 d
                  </span>
                </td>
                <td>
                  <Toggle checked={!p.disabled} onChange={(v) => void setOnSale(p, v)} label={p.disabled ? 'Put on sale' : 'Take off sale'} />
                </td>
                <td className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="sm" variant="line" className="h-8 px-3" onClick={() => (p.custom ? setBuilding(p) : setEditing(p))}>
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    {p.custom ? (
                      <button type="button" onClick={() => void remove(p)} aria-label={`Delete ${p.name}`} data-tip="Delete plan" className="grid size-8 place-items-center text-ink-soft transition-colors hover:bg-sindoor/10 hover:text-sindoor">
                        <Trash2 className="size-4" />
                      </button>
                    ) : (
                      <button type="button" onClick={() => setBuilding({ ...p, code: '', custom: true })} aria-label={`Copy ${p.name} as a new plan`} data-tip="Copy as a new plan" className="grid size-8 place-items-center text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink">
                        <Copy className="size-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <p className="flex items-center gap-2 border-t border-ink/10 px-5 py-3 text-xs text-ink-soft">
        <Tag className="size-3.5 shrink-0" /> Built-in plans live in code, so they can be renamed, re-priced or taken off sale but not deleted. Use the copy button to start a new plan from one.
      </p>
      {editing && editing.defaults && <PlanDialog p={editing} def={editing.defaults} onClose={() => setEditing(null)} onSaved={saved} />}
      {building && <CustomPlanDialog plan={building === 'new' ? null : building} onClose={() => setBuilding(null)} onSaved={saved} />}
    </SectionCard>
  );
}

/** The full override the API expects, built from what is live now. */
function planBody(p: PriceRow) {
  return {
    pricePaise: p.override?.pricePaise ?? null,
    mrpPaise: p.override?.mrpPaise ?? null,
    name: p.override?.name ?? null,
    description: p.override?.description ?? null,
    highlight: p.override?.highlight ?? null,
    disabled: p.override?.disabled ?? false,
  };
}

/** An admin-made plan as the API takes it, from what is live now. */
function customBody(p: PriceRow) {
  return {
    name: p.name,
    description: p.description,
    pricePaise: p.basePricePaise,
    // Live mrpPaise falls back to the pre-sale price during a sale; send only a real MRP.
    mrpPaise: p.mrpPaise && p.mrpPaise !== p.basePricePaise ? p.mrpPaise : null,
    features: p.features,
    credits: p.credits ?? {},
    placement: p.placement ?? 'plan',
    highlight: Boolean(p.highlight),
    active: !p.disabled,
    sortOrder: p.sortOrder ?? 100,
  };
}

/** Create or edit an admin-made plan; `plan.code === ''` means "new, prefilled from a copy". */
function CustomPlanDialog({ plan, onClose, onSaved }: { plan: PriceRow | null; onClose: () => void; onSaved: (rows: PriceRow[]) => void }) {
  const editingExisting = Boolean(plan?.code);
  const [name, setName] = useState(plan ? (editingExisting ? plan.name : `${plan.name} Plus`) : '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [price, setPrice] = useState(plan ? String(plan.basePricePaise / 100) : '');
  const [mrp, setMrp] = useState(plan?.mrpPaise && plan.mrpPaise !== plan.basePricePaise ? String(plan.mrpPaise / 100) : '');
  const [features, setFeatures] = useState<Feature[]>(plan?.features ?? []);
  const [credits, setCredits] = useState<Partial<Record<Feature, string>>>(
    Object.fromEntries(Object.entries(plan?.credits ?? {}).map(([f, n]) => [f, String(n)])) as Partial<Record<Feature, string>>,
  );
  const [placement, setPlacement] = useState<PlanPlacement>(plan?.placement ?? 'plan');
  const [highlight, setHighlight] = useState(Boolean(plan?.highlight));
  const [active, setActive] = useState(editingExisting ? !plan!.disabled : true);
  const [sortOrder, setSortOrder] = useState(String(plan?.sortOrder ?? 100));
  const [busy, setBusy] = useState(false);
  const discount = mrp && Number(mrp) > Number(price) ? Math.round((1 - Number(price) / Number(mrp)) * 100) : 0;
  const isCredit = (f: Feature) => (CREDIT_FEATURES as readonly Feature[]).includes(f);

  function toggleFeature(f: Feature) {
    setFeatures((list) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]));
    if (isCredit(f) && !credits[f]) setCredits((c) => ({ ...c, [f]: f === 'ai_background' ? '10' : '1' }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!features.length) {
      toast.error('Pick at least one thing the plan unlocks');
      return;
    }
    const body = {
      name: name.trim(),
      description: description.trim(),
      pricePaise: Math.round(Number(price) * 100),
      mrpPaise: mrp ? Math.round(Number(mrp) * 100) : null,
      features,
      credits: Object.fromEntries(features.filter(isCredit).map((f) => [f, Math.max(1, Number(credits[f]) || 1)])),
      placement,
      highlight,
      active,
      sortOrder: Number(sortOrder) || 0,
    };
    setBusy(true);
    try {
      const rows = await call(
        api<PriceRow[]>(editingExisting ? `/admin/plans/${plan!.code}` : '/admin/plans', { method: editingExisting ? 'PUT' : 'POST', json: body }),
        editingExisting ? `${body.name} saved` : `${body.name} created${active ? ' and on sale' : ''}`,
      );
      onSaved(rows);
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={editingExisting ? `Edit plan: ${plan!.name}` : 'New plan'} size="lg">
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <Field label="Name" hint="e.g. Wedding Season Pack">
          {(id, d) => <Input id={id} aria-describedby={d} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} />}
        </Field>
        <Field label="What is included" hint="Shown on the pricing page and at checkout. Separate points with commas or +">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required minLength={4} maxLength={300} />}
        </Field>
        <div>
          <p className="mb-2 text-[0.95rem] font-medium">Unlocks</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FEATURES.map((f) => {
              const on = features.includes(f);
              return (
                <div key={f} className={clsx('flex items-center gap-2 border px-3 py-2 text-sm', on ? 'border-ink/40' : 'border-ink/10')}>
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="size-4 accent-[var(--color-ink)]" checked={on} onChange={() => toggleFeature(f)} />
                    {FEATURE_LABELS[f]}
                  </label>
                  {on && isCredit(f) && (
                    <Input
                      type="number"
                      min={1}
                      max={1000}
                      value={credits[f] ?? '1'}
                      onChange={(e) => setCredits((c) => ({ ...c, [f]: e.target.value }))}
                      aria-label={`How many: ${FEATURE_LABELS[f]}`}
                      className="h-8 w-16"
                    />
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-ink-soft">Numbers are credits for things spent one at a time (AI clips, AI backgrounds, extra years online). Buying twice adds them up.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Price (₹)">{(id) => <Input id={id} type="number" min={1} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />}</Field>
          <Field label="MRP (₹, optional)" hint={discount ? `Shows ${discount}% off` : 'Crossed-out price'}>
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} step={1} value={mrp} onChange={(e) => setMrp(e.target.value)} />}
          </Field>
          <Field label="Shown as">
            {(id) => (
              <Select id={id} value={placement} onChange={(e) => setPlacement(e.target.value as PlanPlacement)}>
                <option value="plan">Main plan</option>
                <option value="addon">Add-on</option>
              </Select>
            )}
          </Field>
          <Field label="Order" hint="Lower shows first">
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />}
          </Field>
        </div>
        <div className="flex flex-col gap-3 border border-ink/10 p-3 text-sm">
          <label className="flex items-center justify-between gap-3">
            <span>
              Most popular ribbon
              <span className="block text-xs text-ink-soft">Highlights this plan on the pricing page</span>
            </span>
            <Toggle checked={highlight} onChange={setHighlight} label="Most popular ribbon" />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>
              For sale
              <span className="block text-xs text-ink-soft">Off = saved but hidden from pricing and checkout</span>
            </span>
            <Toggle checked={active} onChange={setActive} label="For sale" />
          </label>
        </div>
        <p className="flex items-center gap-2 border border-dashed border-ink/15 px-3 py-2 text-[0.8125rem] text-ink-soft">
          <Tag className="size-4 shrink-0" /> Sales and coupons can target this plan. Each order stores what it unlocked, so later edits never change past purchases.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            {editingExisting ? 'Save plan' : 'Create plan'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PlanDialog({ p, def, onClose, onSaved }: { p: PriceRow; def: NonNullable<PriceRow['defaults']>; onClose: () => void; onSaved: (rows: PriceRow[]) => void }) {
  const [name, setName] = useState(p.name);
  const [description, setDescription] = useState(p.description);
  const [price, setPrice] = useState(String(p.basePricePaise / 100));
  const [mrp, setMrp] = useState(String(((p.override?.mrpPaise ?? def.mrpPaise) ?? 0) / 100 || ''));
  const [highlight, setHighlight] = useState(Boolean(p.highlight));
  const [onSale, setOnSale] = useState(!p.disabled);
  const [busy, setBusy] = useState(false);
  const discount = mrp && Number(mrp) > Number(price) ? Math.round((1 - Number(price) / Number(mrp)) * 100) : 0;

  async function save(reset = false) {
    setBusy(true);
    try {
      const body = reset
        ? { pricePaise: null, mrpPaise: null, name: null, description: null, highlight: null, disabled: false }
        : {
            pricePaise: Math.round(Number(price) * 100),
            mrpPaise: mrp ? Math.round(Number(mrp) * 100) : null,
            name: name.trim(),
            description: description.trim(),
            highlight,
            disabled: !onSale,
          };
      const rows = await call(api<PriceRow[]>(`/admin/prices/${p.code}`, { method: 'PUT', json: body }), reset ? `${def.name} is back to the defaults` : `${body.name ?? def.name} saved`);
      onSaved(rows);
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={`Edit plan: ${p.name}`} size="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="flex flex-col gap-4"
      >
        <Field label="Name" hint={`Default: ${def.name}`}>
          {(id, d) => <Input id={id} aria-describedby={d} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} />}
        </Field>
        <Field label="What is included" hint="Shown on the pricing page and at checkout">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} required minLength={4} maxLength={300} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)" hint={`Default ${inr(def.pricePaise)}`}>
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />}
          </Field>
          <Field label="MRP (₹, optional)" hint={discount ? `Shows as ${discount}% off` : def.mrpPaise ? `Default ${inr(def.mrpPaise)}` : 'Crossed-out price'}>
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} step={1} value={mrp} onChange={(e) => setMrp(e.target.value)} />}
          </Field>
        </div>
        <div className="flex flex-col gap-3 border border-ink/10 p-3 text-sm">
          <label className="flex items-center justify-between gap-3">
            <span>
              Most popular ribbon
              <span className="block text-xs text-ink-soft">Highlights this plan on the pricing page</span>
            </span>
            <Toggle checked={highlight} onChange={setHighlight} label="Most popular ribbon" />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>
              For sale
              <span className="block text-xs text-ink-soft">Off = hidden from pricing and refused at checkout; existing buyers keep it</span>
            </span>
            <Toggle checked={onSale} onChange={setOnSale} label="For sale" />
          </label>
        </div>
        <p className="flex items-center gap-2 border border-dashed border-ink/15 px-3 py-2 text-[0.8125rem] text-ink-soft">
          <Tag className="size-4 shrink-0" /> Sales and coupons apply on top of this price. Existing paid orders keep the price they were bought at.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {p.override && (
            <Button type="button" variant="quiet" size="sm" onClick={() => void save(true)} disabled={busy}>
              Reset to defaults
            </Button>
          )}
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            Save plan
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function RowActions({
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
        <Link href={emailHref} aria-label="Email this offer" data-tip="Email this offer" className="grid size-8 place-items-center text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink">
          <Mail className="size-4" />
        </Link>
      )}
      <button type="button" onClick={onEdit} aria-label="Edit" data-tip="Edit" className="grid size-8 place-items-center text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink">
        <Pencil className="size-4" />
      </button>
      <button type="button" onClick={onDelete} aria-label="Delete" data-tip="Delete" className="grid size-8 place-items-center text-ink-soft transition-colors hover:bg-sindoor/10 hover:text-sindoor">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
