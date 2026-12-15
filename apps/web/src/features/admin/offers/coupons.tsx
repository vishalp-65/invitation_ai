'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sparkles, Ticket, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { ago, Badge, BulkBar, compactINR, Empty, inr, num, shortDate, Skeleton, Table, toDate } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';
import { BulkCouponDialog, CouponDialog } from './coupon-dialogs';
import { RowActions, SectionCard, liveState, useProductNames } from './shared';

export interface Coupon {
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

// ---------------- Coupons ----------------

export function Coupons() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => api<Coupon[]>('/admin/coupons') });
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
          <div className="w-40">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a code" aria-label="Find a coupon" className="h-9" />
          </div>
          <Button size="sm" variant="line" onClick={() => setBulk(true)}>
            <Sparkles className="size-4" /> Generate codes
          </Button>
          <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New coupon
          </Button>
        </div>
      }
    >
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="p-5">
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
              className="size-4 accent-[var(--color-primary)]"
              checked={rows.length > 0 && rows.every((c) => picked.has(c.id))}
              onChange={(e) => setPicked(e.target.checked ? new Set(rows.map((c) => c.id)) : new Set())}
            />,
            'Code',
            'Discount',
            'Products',
            'Used',
            'Revenue',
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
                  <input type="checkbox" aria-label={`Select ${c.code}`} className="size-4 accent-[var(--color-primary)]" checked={picked.has(c.id)} onChange={() => toggle(c.id)} />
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
                <td className="whitespace-nowrap tabular-nums">
                  {c.stats.revenuePaise ? compactINR(c.stats.revenuePaise) : '—'}
                  {c.stats.discountPaise > 0 && <span className="block text-xs text-ink-soft">{compactINR(c.stats.discountPaise)} given away</span>}
                </td>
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
