'use client';

import { type FlagDto } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Badge, Card, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { confirmDialog } from '@/components/ui/confirm';

// ---------------- Switches ----------------

export function Switches({ owner }: { owner: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'flags'], queryFn: () => api<FlagDto[]>('/admin/flags') });
  const [editing, setEditing] = useState<FlagDto | 'new' | null>(null);
  const save = async (key: string, body: { enabled: boolean; rolloutPct: number; description?: string | null; message?: string | null }, ok: string) => {
    const rows = await call(api<FlagDto[]>(`/admin/flags/${key}`, { method: 'PUT', json: body }), ok);
    qc.setQueryData(['admin', 'flags'], rows);
    void qc.invalidateQueries({ queryKey: qk.offers });
  };

  return (
    <Card
      title="Switches"
      description="Kill switches stop a feature for customers within seconds (admins are never blocked). Custom switches roll a feature out to a share of people."
      pad={false}
      action={
        owner && (
          <Button size="sm" variant="line" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New roll-out
          </Button>
        )
      }
    >
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading || !data ? (
        <Skeleton className="m-5 h-48" />
      ) : (
        <Table head={['Switch', 'State', 'Roll-out', 'Customer message', '']}>
          {data.map((f) => {
            const danger = f.key === 'maintenance' ? f.enabled : !f.enabled;
            return (
              <tr key={f.key}>
                <td className="max-w-80">
                  <p className="font-medium">{f.builtin ? labelFor(f.key) : <code>{f.key}</code>}</p>
                  <p className="text-xs text-ink-soft">{f.description}</p>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={f.enabled}
                      disabled={!owner}
                      label={f.key}
                      onChange={async (v) => {
                        const warn = f.key === 'maintenance' ? (v ? 'Turn on maintenance mode? Customers cannot save anything until you turn it off.' : null) : !v ? `Switch off “${labelFor(f.key)}” for all customers?` : null;
                        if (warn && !(await confirmDialog(warn))) return;
                        void save(f.key, { enabled: v, rolloutPct: f.rolloutPct, description: f.builtin ? null : f.description, message: f.message }, v ? 'Switched on' : 'Switched off');
                      }}
                    />
                    {danger && <Badge tone={f.key === 'maintenance' ? 'warn' : 'bad'}>{f.key === 'maintenance' ? 'On' : 'Off'}</Badge>}
                  </div>
                </td>
                <td className="tabular-nums">{f.builtin ? '—' : `${f.rolloutPct}%`}</td>
                <td className="max-w-64 truncate text-xs text-ink-soft">{f.message ?? '—'}</td>
                <td className="text-right">
                  {owner && (
                    <Button size="sm" variant="quiet" className="h-8 px-3" onClick={() => setEditing(f)}>
                      Edit
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {!owner && <p className="border-t border-ink/10 px-5 py-3 text-xs text-ink-soft">Only owners can change switches.</p>}
      {editing && <FlagDialog flag={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(rows) => qc.setQueryData(['admin', 'flags'], rows)} />}
    </Card>
  );
}

const FLAG_LABELS: Record<string, string> = {
  maintenance: 'Maintenance mode',
  signups: 'New sign-ups',
  checkout: 'Checkout & payments',
  ai_generation: 'AI generation',
  video_render: 'Video rendering',
  print_orders: 'Print orders',
  marketplace: 'Designer marketplace',
};

const labelFor = (k: string) => FLAG_LABELS[k] ?? k;

function FlagDialog({ flag, onClose, onSaved }: { flag: FlagDto | null; onClose: () => void; onSaved: (rows: FlagDto[]) => void }) {
  const [key, setKey] = useState(flag?.key ?? '');
  const [enabled, setEnabled] = useState(flag?.enabled ?? true);
  const [pct, setPct] = useState(String(flag?.rolloutPct ?? 10));
  const [description, setDescription] = useState(flag?.builtin ? '' : (flag?.description ?? ''));
  const [message, setMessage] = useState(flag?.message ?? '');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const rows = await call(
        api<FlagDto[]>(`/admin/flags/${key}`, { method: 'PUT', json: { enabled, rolloutPct: flag?.builtin ? 100 : Number(pct), description: description.trim() || null, message: message.trim() || null } }),
        'Saved',
      );
      onSaved(rows);
      void qc.invalidateQueries({ queryKey: qk.offers });
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!flag || !(await confirmDialog(`Delete switch ${flag.key}? Code checking it falls back to its default.`))) return;
    const rows = await call(api<FlagDto[]>(`/admin/flags/${flag.key}`, { method: 'DELETE' }), 'Deleted');
    onSaved(rows);
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title={flag ? `Switch: ${flag.builtin ? labelFor(flag.key) : flag.key}` : 'New roll-out'}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {!flag && (
          <Field label="Key" hint="Used in code: useFlag('new-editor')">
            {(id, d) => <Input id={id} aria-describedby={d} value={key} onChange={(e) => setKey(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))} required minLength={2} maxLength={40} className="font-mono" />}
          </Field>
        )}
        <label className="flex items-center justify-between gap-3 text-sm">
          On
          <Toggle checked={enabled} onChange={setEnabled} label="On" />
        </label>
        {!flag?.builtin && (
          <Field label="Share of people (%)" hint="Stable per person: the same people keep seeing it as you raise the number">
            {(id, d) => <Input id={id} aria-describedby={d} type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} />}
          </Field>
        )}
        {!flag?.builtin && <Field label="What it does">{(id) => <Input id={id} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />}</Field>}
        <Field label="Message to customers (optional)" hint="Shown when this blocks something, or as the maintenance notice. Hindi is fine.">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} maxLength={200} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
        <div className="flex justify-between gap-2">
          {flag && !flag.builtin ? (
            <Button type="button" variant="quiet" size="sm" onClick={() => void remove()}>
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="line" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="solid" size="sm" loading={busy}>
              Save
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
