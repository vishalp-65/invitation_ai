'use client';

import type { UserRole } from '@cardai/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Ban, Download, LogOut, Search, StickyNote, Users } from 'lucide-react';
import dynamic from 'next/dynamic';
import { LoadError } from '@/components/ui/load-error';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { controlClass, Select } from '@/components/ui/field';
import { ago, Badge, BulkBar, downloadCsv, duration, Empty, inr, num, PageHeader, Pager, Segmented, shortDate, Skeleton, Table } from '@/features/admin/ui';
import { Avatar, ROLE_LABEL, ROLE_TONE } from '@/features/admin/users/parts';
import type { UserRow } from '@/features/admin/users/types';
import { api, ApiError } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';

/** Opened from a row; not part of the first load. */
const UserDrawer = dynamic(() => import('@/features/admin/users/user-drawer').then((m) => m.UserDrawer), { ssr: false });

type Sort = 'new' | 'active' | 'spend' | 'seen';
const SORTS: Record<Sort, string> = { new: 'Newest first', active: 'Most time (30 d)', spend: 'Top spenders', seen: 'Recently active' };

type Status = 'all' | 'active' | 'paying' | 'disabled';

export default function AdminUsersPage() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<Status>('all');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>('new');
  const deepLink = useSearchParams().get('user');
  const [open, setOpen] = useState<string | null>(deepLink);
  const [exporting, setExporting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const qcList = useQueryClient();
  async function bulk(action: 'disable' | 'enable' | 'sign-out') {
    const ids = [...picked];
    const words = { disable: 'Disable', enable: 'Enable', 'sign-out': 'Sign out' }[action];
    if (action !== 'enable' && !(await confirmDialog(`${words} ${ids.length} account(s)? Admins and your own account are skipped.`))) return;
    try {
      const r = await api<{ updated: number; skipped: number }>('/admin/users/bulk', { method: 'POST', json: { ids, action } });
      toast.success(`${r.updated} updated${r.skipped ? `, ${r.skipped} skipped` : ''}`);
      setPicked(new Set());
      void qcList.invalidateQueries({ queryKey: ['admin', 'users'] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update');
    }
  }
  useEffect(() => setOpen(deepLink), [deepLink]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = new URLSearchParams({ page: String(page) });
  if (debounced) params.set('q', debounced);
  if (role) params.set('role', role);
  if (status !== 'all') params.set('status', status);
  if (sort !== 'new') params.set('sort', sort);
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['admin', 'users', params.toString()],
    queryFn: () => api<{ items: UserRow[]; total: number; pageSize: number }>(`/admin/users?${params}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="Everyone who has signed up. Open a person to see their invitations, payments, time in the app and what they did."
        actions={
          <Button
            size="sm"
            variant="line"
            loading={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                await downloadCsv('/admin/users/export', `noyta-users-${new Date().toISOString().slice(0, 10)}.csv`);
              } catch {
                toast.error('Export failed');
              } finally {
                setExporting(false);
              }
            }}
          >
            <Download className="size-4" /> Export CSV
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center">
        <Segmented
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
          label="Status"
          options={[
            { value: 'all', label: 'All' },
            { value: 'paying', label: 'Paying' },
            { value: 'active', label: 'Active' },
            { value: 'disabled', label: 'Disabled' },
          ]}
        />
        <div className="flex min-w-0 flex-1 flex-wrap gap-2 xl:flex-nowrap xl:justify-end">
          <label className="relative min-w-[180px] flex-1 max-sm:basis-full xl:max-w-sm">
            <span className="sr-only">Search users</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className={`${controlClass} h-10 w-full pl-9 pr-3 text-sm`} />
          </label>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as UserRole | '');
              setPage(1);
            }}
            aria-label="Role"
            className="h-10 w-auto min-w-36 text-sm font-medium"
          >
            <option value="">All roles</option>
            <option value="user">Customers</option>
            <option value="designer">Designers</option>
            <option value="agent">Agents</option>
            <option value="admin">Admins</option>
          </Select>
          <Select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as Sort);
              setPage(1);
            }}
            aria-label="Sort"
            className="h-10 w-auto min-w-36 text-sm font-medium"
          >
            {(Object.keys(SORTS) as Sort[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <section className={clsx('rounded-[var(--radius-card)] border border-ink/10 bg-surface transition-opacity', isFetching && !isLoading && 'opacity-70')}>
        {!data && isError ? (
          <LoadError className="m-5" onRetry={refetch} />
        ) : isLoading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <div className="p-5">
            <Empty icon={<Users className="size-6" />} title="No users found">
              Try a different search or filter.
            </Empty>
          </div>
        ) : (
          <>
            <Table
              head={[
                <input
                  key="all"
                  type="checkbox"
                  aria-label="Select all on this page"
                  className="size-4 accent-[var(--color-primary)]"
                  checked={data.items.every((u) => picked.has(u.id))}
                  onChange={(e) => setPicked(e.target.checked ? new Set(data.items.map((u) => u.id)) : new Set())}
                />,
                'Person',
                'Role',
                'Joined',
                'Last active',
                'Time (30 d)',
                'Invites',
                'Paid',
                'Spent',
                '',
              ]}
            >
              {data.items.map((u) => (
                <tr key={u.id} onClick={() => setOpen(u.id)} className="cursor-pointer">
                  <td className="w-8" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${u.name ?? u.email}`}
                      className="size-4 accent-[var(--color-primary)]"
                      checked={picked.has(u.id)}
                      onChange={() =>
                        setPicked((cur) => {
                          const n = new Set(cur);
                          if (n.has(u.id)) n.delete(u.id);
                          else n.add(u.id);
                          return n;
                        })
                      }
                    />
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar u={u} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.name ?? 'No name'}</p>
                        <p className="truncate text-xs text-ink-soft">{u.email ?? u.phone ?? '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-ink-soft">{shortDate(u.createdAt)}</td>
                  <td className="whitespace-nowrap text-ink-soft">{ago(u.lastSeenAt)}</td>
                  <td className="whitespace-nowrap tabular-nums">{u.activeSeconds30 ? duration(u.activeSeconds30 / 60) : '—'}</td>
                  <td className="tabular-nums">{num(u.events)}</td>
                  <td className="tabular-nums">{num(u.orders)}</td>
                  <td className="font-medium tabular-nums">{u.spentPaise ? inr(u.spentPaise) : '—'}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      {u.hasNote && <StickyNote className="size-3.5 text-ink-soft" aria-label="Has a note" />}
                      {u.disabledAt && <Badge tone="bad">Disabled</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
            <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
          </>
        )}
      </section>

      {open && <UserDrawer id={open} onClose={() => setOpen(null)} />}
      {picked.size > 0 && (
        <BulkBar count={picked.size} onClear={() => setPicked(new Set())}>
          <Button size="sm" variant="line" onClick={() => void bulk('sign-out')}>
            <LogOut className="size-3.5" /> Sign out
          </Button>
          <Button size="sm" variant="line" onClick={() => void bulk('enable')}>
            Enable
          </Button>
          <Button size="sm" variant="danger" onClick={() => void bulk('disable')}>
            <Ban className="size-3.5" /> Disable
          </Button>
        </BulkBar>
      )}
    </>
  );
}
