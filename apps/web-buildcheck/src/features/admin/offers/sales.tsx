'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Percent, Plus } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/features/admin/call';
import { qk } from '@/lib/hooks';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Badge, Empty, fromLocalInput, shortDate, Skeleton, Table, toDate, toLocalInput } from '@/features/admin/ui';
import { api } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';
import { DateRange, ProductPicker, RowActions, SectionCard, liveState, useProductNames } from './shared';

interface Sale {
  id: string;
  name: string;
  percentOff: number;
  productCodes: string[];
  startsAt: string;
  endsAt: string;
  active: boolean;
}

// ---------------- Sales ----------------

export function Sales() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'sales'], queryFn: () => api<Sale[]>('/admin/sales') });
  const [editing, setEditing] = useState<Sale | 'new' | null>(null);
  const productNames = useProductNames();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'sales'] });
    void qc.invalidateQueries({ queryKey: qk.offers });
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
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="p-5">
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
