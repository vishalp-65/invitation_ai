'use client';

import { FileDown, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { downloadCsv } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';

/** DPDP Act requests: log them, give a copy of the data, or erase the account (owners only). */
export function PrivacyBox({ userId, label, erased, onErased }: { userId: string; label: string; erased: boolean; onErased: () => void }) {
  const [erasing, setErasing] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  async function exportData() {
    setBusy(true);
    try {
      await api(`/admin/users/${userId}/data-requests`, { method: 'POST', json: { kind: 'export', note: 'Exported from the console' } });
      await downloadCsv(`/admin/users/${userId}/data-export`, `noyta-data-${userId.slice(0, 8)}.json`);
      toast.success('Data file downloaded. Send it to the person from your support email.');
    } catch {
      toast.error('Export failed');
    } finally {
      setBusy(false);
    }
  }

  async function erase() {
    setBusy(true);
    try {
      await api(`/admin/users/${userId}/data-requests`, { method: 'POST', json: { kind: 'erasure', note: 'Erased from the console' } });
      const r = await api<{ invitationsDeleted: number; invitationsBlanked: number; files: number }>(`/admin/users/${userId}/erase`, { method: 'POST', json: { confirm: 'DELETE' } });
      toast.success(`Erased: ${r.invitationsDeleted} invitations deleted, ${r.invitationsBlanked} blanked (paid), ${r.files} files.`);
      setErasing(false);
      onErased();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not erase');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-5 mt-4 flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-ink/10 p-3">
      <p className="mr-auto text-sm">
        Privacy <span className="block text-xs text-ink-soft">Data-protection requests (DPDP Act)</span>
      </p>
      <Button size="sm" variant="line" loading={busy && !erasing} onClick={() => void exportData()}>
        <FileDown className="size-4" /> Copy of data
      </Button>
      {!erased && (
        <Button size="sm" variant="line" className="hover:border-sindoor hover:text-sindoor" onClick={() => setErasing(true)}>
          <Trash2 className="size-4" /> Erase
        </Button>
      )}
      {erasing && (
        <Dialog open onClose={() => setErasing(false)} title={`Erase ${label}?`}>
          <div className="flex flex-col gap-4 text-sm">
            <p>This permanently deletes their invitations, guest lists, RSVPs, photos, files and activity, and scrubs their name, email and phone. They are signed out and cannot sign in again.</p>
            <p className="rounded-[var(--radius-control)] border border-dashed border-ink/15 px-3 py-2 text-ink-soft">Paid orders stay (amount and date only) because GST rules require keeping invoices; those invitations are blanked instead of deleted. This cannot be undone.</p>
            <Field label="Type DELETE to confirm">{(id) => <Input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}</Field>
            <div className="flex justify-end gap-2">
              <Button variant="line" size="sm" onClick={() => setErasing(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" disabled={typed !== 'DELETE'} loading={busy} onClick={() => void erase()}>
                Erase permanently
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
