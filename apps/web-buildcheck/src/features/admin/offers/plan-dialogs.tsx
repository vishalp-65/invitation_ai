'use client';

import { CREDIT_FEATURES, FEATURE_LABELS, FEATURES, type Feature, type PlanPlacement } from '@cardai/shared';
import { clsx } from 'clsx';
import { Tag } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { inr, Toggle } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api } from '@/lib/api';
import type { PriceRow } from './plan-body';

/** Create or edit an admin-made plan; `plan.code === ''` means "new, prefilled from a copy". */
export function CustomPlanDialog({ plan, onClose, onSaved }: { plan: PriceRow | null; onClose: () => void; onSaved: (rows: PriceRow[]) => void }) {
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
                <div key={f} className={clsx('flex items-center gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-sm', on ? 'border-primary/50' : 'border-ink/10')}>
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={on} onChange={() => toggleFeature(f)} />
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
        <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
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
        <p className="flex items-center gap-2 rounded-[var(--radius-control)] border border-dashed border-ink/15 px-3 py-2 text-[0.8125rem] text-ink-soft">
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

export function PlanDialog({ p, def, onClose, onSaved }: { p: PriceRow; def: NonNullable<PriceRow['defaults']>; onClose: () => void; onSaved: (rows: PriceRow[]) => void }) {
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
        <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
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
        <p className="flex items-center gap-2 rounded-[var(--radius-control)] border border-dashed border-ink/15 px-3 py-2 text-[0.8125rem] text-ink-soft">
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
