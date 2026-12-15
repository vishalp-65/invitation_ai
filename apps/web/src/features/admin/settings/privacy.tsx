'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { Badge, Card, Empty, shortDate, Skeleton, Table } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import { Select } from '@/components/ui/select';
import { confirmDialog } from '@/components/ui/confirm';

interface DataReq {
  id: string;
  user_id: string;
  kind: 'export' | 'erasure';
  status: string;
  note: string | null;
  name: string | null;
  email: string | null;
  handledByName: string | null;
  created_at: string;
  completed_at: string | null;
}

// ---------------- Data requests ----------------

export function Privacy() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'data-requests'], queryFn: () => api<DataReq[]>('/admin/data-requests') });
  async function act(id: string, action: 'done' | 'rejected' | 'open' | 'delete') {
    if (action === 'delete' && !(await confirmDialog('Delete this record? Keep it if you may need to show the request was handled.'))) return;
    try {
      await (action === 'delete' ? api(`/admin/data-requests/${id}`, { method: 'DELETE' }) : api(`/admin/data-requests/${id}`, { method: 'PATCH', json: { status: action } }));
      void qc.invalidateQueries({ queryKey: ['admin', 'data-requests'] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed');
    }
  }
  return (
    <Card
      title="Data-protection requests"
      description="Under the DPDP Act 2023 people can ask for a copy of their data or for it to be erased. Log and handle each request from the person's page in Users; this is the record."
      pad={false}
    >
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading || !data ? (
        <Skeleton className="m-5 h-40" />
      ) : !data.length ? (
        <div className="p-5">
          <Empty title="No requests yet">When someone writes in, open them in Users → Privacy.</Empty>
        </div>
      ) : (
        <Table head={['Requested', 'Person', 'Type', 'Status', 'Handled by', 'Note', '']}>
          {data.map((r) => {
            const overdue = r.status === 'open' && Date.now() - new Date(r.created_at).getTime() > 25 * 86400_000;
            return (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{shortDate(r.created_at)}</td>
                <td>{r.name ?? r.email ?? r.user_id.slice(0, 8)}</td>
                <td>{r.kind === 'export' ? 'Copy of data' : 'Erasure'}</td>
                <td>{r.status === 'done' ? <Badge tone="good">Done {r.completed_at ? shortDate(r.completed_at) : ''}</Badge> : r.status === 'rejected' ? <Badge>Rejected</Badge> : <Badge tone={overdue ? 'bad' : 'warn'}>{overdue ? 'Overdue' : 'Open'}</Badge>}</td>
                <td>{r.handledByName ?? '—'}</td>
                <td className="max-w-56 truncate text-xs text-ink-soft">{r.note ?? '—'}</td>
                <td>
                  <Select
                    aria-label="Change request"
                    className="h-8 w-auto min-w-32 text-xs"
                    value=""
                    onChange={(e) => e.target.value && void act(r.id, e.target.value as 'done' | 'rejected' | 'open' | 'delete')}
                  >
                    <option value="">Actions…</option>
                    {r.status !== 'done' && <option value="done">Mark done</option>}
                    {r.status !== 'rejected' && <option value="rejected">Mark rejected</option>}
                    {r.status !== 'open' && <option value="open">Re-open</option>}
                    <option value="delete">Delete record</option>
                  </Select>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}
