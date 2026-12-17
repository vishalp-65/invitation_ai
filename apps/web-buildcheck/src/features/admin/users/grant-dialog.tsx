'use client';

import { PRODUCT_CODES, PRODUCTS, type ProductCode } from '@cardai/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/field';
import { inr } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import type { UserDetail } from './types';

/** Comp a plan onto one of the user's invitations (support, goodwill). No order or revenue is created. */
export function GrantDialog({ userId, events, onClose, onDone }: { userId: string; events: UserDetail['events']; onClose: () => void; onDone: (d: UserDetail) => void }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? '');
  const [productCode, setProductCode] = useState<ProductCode>('website');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const next = await api<UserDetail>(`/admin/users/${userId}/grant`, { method: 'POST', json: { eventId, productCode, reason } });
      toast.success(`${PRODUCTS[productCode].name} given`);
      onDone(next);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not give the plan');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onClose={onClose} title="Give a plan for free">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Invitation">
          {(fid) => (
            <Select id={fid} value={eventId} onChange={(e) => setEventId(e.target.value)} required>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Plan">
          {(fid) => (
            <Select id={fid} value={productCode} onChange={(e) => setProductCode(e.target.value as ProductCode)}>
              {PRODUCT_CODES.map((c) => (
                <option key={c} value={c}>
                  {PRODUCTS[c].name} ({inr(PRODUCTS[c].pricePaise)})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Reason" hint="Saved in the admin log">
          {(fid, d) => <Textarea id={fid} aria-describedby={d} rows={2} minLength={3} maxLength={200} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Render failed twice, goodwill" />}
        </Field>
        <p className="rounded-[var(--radius-control)] border border-dashed border-ink/15 px-3 py-2 text-[0.8125rem] text-ink-soft">Unlocks the plan on that invitation right away. No payment or order is recorded, so revenue is not affected.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            Give plan
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
