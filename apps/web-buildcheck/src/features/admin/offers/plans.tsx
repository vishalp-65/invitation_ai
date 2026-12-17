'use client';

import { FEATURE_LABELS } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Copy, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/features/admin/call';
import { qk } from '@/lib/hooks';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Badge, compactINR, Empty, inr, num, Segmented, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { api } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';
import { type PriceRow, customBody, planBody } from './plan-body';
import { CustomPlanDialog, PlanDialog } from './plan-dialogs';
import { SectionCard } from './shared';

// ---------------- Plans ----------------

export function Plans() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'prices'], queryFn: () => api<PriceRow[]>('/admin/prices') });
  const [editing, setEditing] = useState<PriceRow | null>(null);
  const [building, setBuilding] = useState<PriceRow | 'new' | null>(null);
  const [view, setView] = useState<'all' | 'custom' | 'builtin' | 'off'>('all');
  const saved = (rows: PriceRow[]) => {
    qc.setQueryData(['admin', 'prices'], rows);
    void qc.invalidateQueries({ queryKey: qk.offers });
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
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading || !data ? (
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
