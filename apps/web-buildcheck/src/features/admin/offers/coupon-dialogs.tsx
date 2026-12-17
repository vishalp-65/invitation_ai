'use client';

import { Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { DateTimePicker } from '@/components/ui/time-picker';
import { fromLocalInput, toLocalInput, Toggle } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { copyText } from '@/lib/copy-text';
import { api } from '@/lib/api';
import type { Coupon } from './coupons';
import { DateRange, ProductPicker } from './shared';

/** Generates many unique single-use codes (PREFIX-XXXXXX) and hands them back for download. */
export function BulkCouponDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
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
          <Button size="sm" variant="line" onClick={() => void copyText(codes.join('\n')).then((ok) => ok && toast.success('Copied'))}>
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

function CouponRules({ firstOnly, onFirstOnly, minAmount, onMinAmount }: { firstOnly: boolean; onFirstOnly: (v: boolean) => void; minAmount: string; onMinAmount: (v: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 px-3 py-2 text-sm">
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

export function CouponDialog({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => void }) {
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
