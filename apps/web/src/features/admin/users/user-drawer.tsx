'use client';

import { getEventType, PRODUCTS, type ProductCode, type UserRole } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Ban, Eye, Gift, LogOut, Mail, Pencil, ShieldCheck } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm';
import { Select } from '@/components/ui/field';
import { LoadError } from '@/components/ui/load-error';
import { Drawer, Facts } from '@/features/admin/drawer';
import { ago, Badge, dateTime, EVENT_LABELS, inr, num, Segmented, shortDate, Skeleton, statusWord } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { GrantDialog } from './grant-dialog';
import { NoteBox } from './note-box';
import { Avatar, ROLE_LABEL, ROLE_TONE } from './parts';
import { PrivacyBox } from './privacy-box';
import { ProfileDialog } from './profile-dialog';
import { TimePanel } from './time-panel';
import type { UserDetail } from './types';

/** Opened from a row; not part of the first load. */
const InvitationDrawer = dynamic(() => import('@/features/admin/invitation-drawer').then((m) => m.InvitationDrawer), { ssr: false });

/** One person: details, notes, plans, privacy requests, and what they made, paid and did. */
export function UserDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => api<UserDetail>(`/admin/users/${id}`) });
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'activity' | 'events' | 'orders'>('activity');
  const [granting, setGranting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [openInvite, setOpenInvite] = useState<string | null>(null);

  async function signOutEverywhere() {
    if (!(await confirmDialog('Sign this person out on every device? Open tabs stop working at once.'))) return;
    try {
      await api(`/admin/users/${id}/sign-out`, { method: 'POST' });
      toast.success('Signed out everywhere');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not sign out');
    }
  }

  async function update(body: { role?: UserRole; disabled?: boolean; note?: string | null }, msg: string) {
    setBusy(true);
    try {
      const next = await api<UserDetail>(`/admin/users/${id}`, { method: 'PATCH', json: body });
      qc.setQueryData(['admin', 'user', id], next);
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success(msg);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update');
    } finally {
      setBusy(false);
    }
  }

  const self = me?.id === id;
  const u = data?.user;
  const owner = !me?.adminScopes?.length || me.adminScopes.includes('owner');

  async function viewAs() {
    if (!(await confirmDialog('View the app as this customer? It is read-only and ends after 15 minutes or when you exit.'))) return;
    try {
      const r = await api<{ redirect: string }>(`/admin/users/${id}/impersonate`, { method: 'POST' });
      location.href = r.redirect;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not start');
    }
  }

  return (
    <>
      <Drawer title="User details" onClose={onClose}>
        {!data && isError ? (
          <LoadError className="m-5" onRetry={refetch} />
        ) : isLoading || !data || !u ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-20" />
            <Skeleton className="h-40" />
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4 p-5">
              <Avatar u={u} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-xl">
                  {u.name ?? 'No name'}
                  <button type="button" aria-label="Edit profile" data-tip="Edit profile" onClick={() => setEditing(true)} className="grid size-7 place-items-center rounded-[var(--radius-control)] text-ink-soft hover:bg-ink/[0.05] hover:text-ink">
                    <Pencil className="size-3.5" />
                  </button>
                </p>
                <p className="flex items-center gap-1.5 truncate text-sm text-ink-soft">
                  <Mail className="size-3.5" /> {u.email ?? '—'} {u.google && <Badge>Google</Badge>}
                  {u.email && !u.email.endsWith('@erased.invalid') && (
                    <Link href={`/admin/emails?to=${encodeURIComponent(u.email)}`} className="ml-1 text-xs underline underline-offset-2 hover:text-ink">
                      Email them
                    </Link>
                  )}
                </p>
                {u.phone && <p className="text-sm text-ink-soft">{u.phone}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  {u.disabledAt ? <Badge tone="bad">Disabled {shortDate(u.disabledAt)}</Badge> : <Badge tone="good">Active</Badge>}
                </div>
              </div>
            </div>
            <div className="mx-5">
              <Facts
                cols={4}
                rows={[
                  ['Joined', shortDate(u.createdAt)],
                  ['Last active', ago(u.lastSeenAt)],
                  ['Invitations', num(data.events.length)],
                  ['Total spent', inr(data.spentPaise)],
                ]}
              />
            </div>

            <TimePanel time={data.time} daily={data.daily} />
            {owner && u.role !== 'admin' && <PrivacyBox userId={id} label={u.name ?? u.email ?? 'this person'} erased={Boolean(u.email?.endsWith('@erased.invalid'))} onErased={() => void qc.invalidateQueries({ queryKey: ['admin'] })} />}
            <NoteBox key={u.note ?? ''} note={u.note} busy={busy} onSave={(note) => void update({ note }, note ? 'Note saved' : 'Note removed')} />

            <div className="m-5 flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-ink/10 p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <ShieldCheck className="size-4 text-ink-soft" /> Role
                <Select
                  value={u.role}
                  disabled={busy || self}
                  onChange={(e) => void update({ role: e.target.value as UserRole }, `Role changed to ${e.target.value}`)}
                  className="h-9 w-auto min-w-32 text-sm"
                >
                  <option value="user">Customer</option>
                  <option value="designer">Designer</option>
                  <option value="agent">Agent</option>
                  <option value="admin">Admin</option>
                </Select>
              </label>
              <span className="flex-1" />
              {u.role !== 'admin' && !u.disabledAt && (
                <Button size="sm" variant="line" onClick={() => void viewAs()} title="Read-only, 15 minutes">
                  <Eye className="size-4" /> View as
                </Button>
              )}
              <Button size="sm" variant="line" disabled={self} onClick={() => void signOutEverywhere()}>
                <LogOut className="size-4" /> Sign out everywhere
              </Button>
              <Button size="sm" variant="line" disabled={!data.events.length} onClick={() => setGranting(true)}>
                <Gift className="size-4" /> Give a plan
              </Button>
              {u.disabledAt ? (
                <Button size="sm" variant="line" loading={busy} onClick={() => void update({ disabled: false }, 'Account enabled')}>
                  Enable account
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  loading={busy}
                  disabled={self}
                  onClick={async () => {
                    if ((await confirmDialog(`Disable ${u.name ?? u.email}? They will be signed out everywhere and cannot sign in until you enable them again.`))) void update({ disabled: true }, 'Account disabled');
                  }}
                >
                  <Ban className="size-4" /> Disable account
                </Button>
              )}
              {self && <p className="w-full text-xs text-ink-soft">You can’t change your own role or disable yourself.</p>}
            </div>

            <div className="px-5">
              <Segmented
                value={tab}
                onChange={setTab}
                label="Details"
                options={[
                  { value: 'activity', label: 'Activity', count: data.activity.length },
                  { value: 'events', label: 'Invitations', count: data.events.length },
                  { value: 'orders', label: 'Orders', count: data.orders.length },
                ]}
              />
            </div>
            <div className="p-5 pt-3">
              {tab === 'activity' &&
                (data.activity.length ? (
                  <ol className="relative ml-2 border-l border-ink/10">
                    {data.activity.map((a, i) => (
                      <li key={i} className="mb-3 ml-4">
                        <span className={clsx('absolute -left-[4.5px] mt-1.5 size-2 rounded-full', a.name === 'purchase' ? 'bg-leaf' : a.name === 'signup' ? 'bg-gold' : 'bg-ink-soft/50')} />
                        <p className="text-sm">{EVENT_LABELS[a.name] ?? a.name}</p>
                        <p className="text-xs text-ink-soft">
                          {dateTime(a.createdAt)}
                          {a.path && ` · ${a.path}`}
                          {a.templateId && ` · ${a.templateId}`}
                          {a.device && ` · ${a.device}`}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-ink-soft">No tracked activity yet.</p>
                ))}
              {tab === 'events' &&
                (data.events.length ? (
                  <ul className="divide-y divide-ink/10">
                    {data.events.map((e) => (
                      <li key={e.id} onClick={() => setOpenInvite(e.id)} className="flex cursor-pointer items-center justify-between gap-3 py-2.5 text-sm hover:bg-ink/[0.02]">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{e.title}</p>
                          <p className="truncate text-xs text-ink-soft">
                            {getEventType(e.type)?.label.split(' / ')[0] ?? e.type} · {e.templateId} · {shortDate(e.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs text-ink-soft">{num(e.viewCount)} views</span>
                          {e.suspendedAt ? <Badge tone="bad">Taken down</Badge> : <Badge tone={e.status === 'published' ? 'good' : 'neutral'}>{statusWord(e.status)}</Badge>}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-soft">No invitations yet.</p>
                ))}
              {tab === 'orders' &&
                (data.orders.length ? (
                  <ul className="divide-y divide-ink/10">
                    {data.orders.map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{PRODUCTS[o.productCode as ProductCode]?.name ?? o.productCode}</p>
                          <p className="text-xs text-ink-soft">
                            {dateTime(o.paidAt ?? o.createdAt)}
                            {o.couponCode && ` · ${o.couponCode}`}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-medium tabular-nums">{inr(o.amountPaise)}</span>
                          <Badge tone={o.status === 'paid' ? 'good' : o.status === 'failed' ? 'bad' : 'neutral'}>{statusWord(o.status === 'created' ? 'not paid' : o.status)}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-soft">No orders yet.</p>
                ))}
            </div>
          </>
        )}
      </Drawer>
      {editing && u && (
        <ProfileDialog
          id={id}
          initial={{ name: u.name, locale: u.locale === 'hi' ? 'hi' : 'en', marketingEmails: u.marketingEmails, productEmails: u.productEmails ?? true, whatsappOffers: u.whatsappOffers ?? false, whatsappUpdates: u.whatsappUpdates ?? true, phone: u.phone }}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            void qc.invalidateQueries({ queryKey: ['admin', 'user', id] });
            void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
          }}
        />
      )}
      {openInvite && <InvitationDrawer id={openInvite} onClose={() => setOpenInvite(null)} />}
      {granting && data && (
        <GrantDialog
          userId={id}
          events={data.events}
          onClose={() => setGranting(false)}
          onDone={(next) => {
            qc.setQueryData(['admin', 'user', id], next);
            setGranting(false);
          }}
        />
      )}
    </>
  );
}
