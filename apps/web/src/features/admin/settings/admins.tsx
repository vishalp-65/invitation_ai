'use client';

import { ADMIN_SCOPE_LABEL, ADMIN_SCOPES, type AdminScope } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { ago, Card, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api, ApiError } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';

interface AdminRow {
  id: string;
  name: string | null;
  email: string | null;
  scopes: AdminScope[];
  digest: boolean;
  lastSeenAt: string | null;
  disabledAt: string | null;
}

// ---------------- Admins ----------------

export function Admins({ owner, meId }: { owner: boolean; meId?: string }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'admins'], queryFn: () => api<AdminRow[]>('/admin/admins') });
  const set = (rows: AdminRow[]) => qc.setQueryData(['admin', 'admins'], rows);

  async function toggleScope(a: AdminRow, s: AdminScope) {
    const next = a.scopes.includes(s) ? a.scopes.filter((x) => x !== s) : [...a.scopes.filter((x) => (s === 'owner' ? false : x !== 'owner')), s];
    if (!next.length) return toast.error('An admin needs at least one role.');
    set(await call(api<AdminRow[]>(`/admin/admins/${a.id}/scopes`, { method: 'PUT', json: { scopes: next } }), 'Roles updated'));
  }

  return (
    <Card title="Admins & roles" description="Owner: everything. Support: users, invitations, orders, trust & safety. Marketing: plans, offers, emails, revenue. Content: templates, designs, media. Make someone an admin from Users (owners only)." pad={false}>
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading || !data ? (
        <Skeleton className="m-5 h-40" />
      ) : (
        <Table head={['Admin', ...ADMIN_SCOPES.map((s) => s[0]!.toUpperCase() + s.slice(1)), 'Daily email', 'Last active', '']}>
          {data.map((a) => (
            <tr key={a.id}>
              <td>
                <p className="font-medium">{a.name ?? a.email}</p>
                <p className="text-xs text-ink-soft">{a.email}</p>
              </td>
              {ADMIN_SCOPES.map((s) => (
                <td key={s} title={ADMIN_SCOPE_LABEL[s]}>
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-primary)]"
                    checked={a.scopes.includes(s)}
                    disabled={!owner}
                    aria-label={`${ADMIN_SCOPE_LABEL[s]} for ${a.email}`}
                    onChange={() => void toggleScope(a, s).catch(() => undefined)}
                  />
                </td>
              ))}
              <td>
                <Toggle
                  checked={a.digest}
                  disabled={!owner && a.id !== meId}
                  label="Daily summary email"
                  onChange={(v) => void call(api<AdminRow[]>(`/admin/admins/${a.id}/digest`, { method: 'PUT', json: { on: v } }), v ? 'Daily summary on' : 'Daily summary off').then(set)}
                />
              </td>
              <td className="whitespace-nowrap text-ink-soft">{ago(a.lastSeenAt)}</td>
              <td className="text-right">
                {owner && a.id !== meId && (
                  <Button
                    size="sm"
                    variant="quiet"
                    className="h-8 px-3"
                    onClick={async () => {
                      if (!(await confirmDialog(`Remove admin access for ${a.name ?? a.email}? They keep their customer account.`))) return;
                      try {
                        await api(`/admin/admins/${a.id}`, { method: 'DELETE' });
                        toast.success('Admin access removed');
                        void qc.invalidateQueries({ queryKey: ['admin', 'admins'] });
                      } catch (e) {
                        toast.error(e instanceof ApiError ? e.message : 'Could not remove');
                      }
                    }}
                  >
                    Remove
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="border-t border-ink/10 px-5 py-3 text-xs text-ink-soft">Admins confirm a 6-digit email code once per device every 12 hours. The daily summary arrives at 8 am India time; alerts go to owners and support.</p>
    </Card>
  );
}
