'use client';

import { PRODUCTS, type ProductCode } from '@cardai/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Mail, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Toggle } from '@/features/admin/ui';
import { Drawer, Facts, Section } from '@/features/admin/drawer';
import { FEATURE_LABEL } from '@/features/admin/feature-label';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMe } from '@/lib/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { Badge, dateTime, downloadCsv, Empty, inr, num, PageHeader, Pager, Segmented, Skeleton, statusWord, Table } from '@/features/admin/ui';
import { api, ApiError } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';

/** Opened from a row; not part of the first load. */
const InvitationDrawer = dynamic(() => import('@/features/admin/invitation-drawer').then((m) => m.InvitationDrawer), { ssr: false });

interface OrderRow {
  id: string;
  productCode: string;
  amountPaise: number;
  listPricePaise: number | null;
  discountPaise: number;
  couponCode: string | null;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  provider: string;
  paymentId: string | null;
  createdAt: string;
  paidAt: string | null;
  userName: string | null;
  userEmail: string | null;
  eventTitle: string | null;
  refundedPaise: number;
  refundReason: string | null;
  paymentMethod: string | null;
}

type Status = 'all' | OrderRow['status'];
const TONE = { paid: 'good', created: 'neutral', failed: 'bad', refunded: 'warn' } as const;
const LABEL = { paid: 'Paid', created: 'Not paid', failed: 'Failed', refunded: 'Refunded' } as const;

function ResendReceipt({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    setBusy(true);
    try {
      const r = await api<{ to: string }>(`/admin/orders/${id}/resend-receipt`, { method: 'POST' });
      toast.success(`Receipt sent to ${r.to}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not send the receipt');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size="sm" variant="line" className="h-8 px-3" loading={busy} onClick={() => void resend()} title="Email the receipt to the customer again">
      <Mail className="size-3.5" /> Receipt
    </Button>
  );
}

export default function AdminOrdersPage() {
  const [status, setStatus] = useState<Status>('paid');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), ...(status !== 'all' ? { status } : {}) });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'orders', qs.toString()],
    queryFn: () => api<{ items: OrderRow[]; total: number; paidPaise: number; pageSize: number }>(`/admin/orders?${qs}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every checkout, with what was charged, discounts and coupons."
        actions={
          <>
            {data && (
              <span className="flex items-baseline gap-2 rounded-[var(--radius-control)] border border-ink/10 bg-surface px-4 py-2">
                <span className="text-xs text-ink-soft">Collected</span>
                <span className="font-display text-lg">{inr(data.paidPaise)}</span>
              </span>
            )}
            <Button
              size="sm"
              variant="line"
              onClick={() =>
                void downloadCsv(`/admin/orders/export${status !== 'all' ? `?status=${status}` : ''}`, `noyta-orders-${status}-${new Date().toISOString().slice(0, 10)}.csv`).catch(() => toast.error('Export failed'))
              }
            >
              <Download className="size-4" /> Export CSV
            </Button>
          </>
        }
      />
      <div className="mb-4">
        <Segmented
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
          label="Order status"
          options={[
            { value: 'paid', label: 'Paid' },
            { value: 'created', label: 'Not paid' },
            { value: 'failed', label: 'Failed' },
            { value: 'refunded', label: 'Refunded' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>
      <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface">
        {!data && isError ? (
          <LoadError className="m-5" onRetry={refetch} />
        ) : isLoading ? (
          <Skeleton className="m-5 h-48" />
        ) : !data?.items.length ? (
          <div className="p-5">
            <Empty icon={<ShoppingBag className="size-6" />} title="No orders here" />
          </div>
        ) : (
          <>
            <Table head={['Customer', 'Plan', 'Charged', 'When', 'Status', '']}>
              {data.items.map((o) => (
                <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer">
                  <td>
                    <p className="font-medium">{o.userName ?? 'No name'}</p>
                    <p className="text-xs text-ink-soft">{o.userEmail ?? '—'}</p>
                  </td>
                  <td className="max-w-52">
                    <p>{PRODUCTS[o.productCode as ProductCode]?.name ?? o.productCode}</p>
                    {o.eventTitle && (
                      <p className="truncate text-xs text-ink-soft" title={o.eventTitle}>
                        {o.eventTitle}
                      </p>
                    )}
                  </td>
                  <td className="font-medium tabular-nums">
                    {inr(o.amountPaise)}
                    {o.refundedPaise > 0 && <span className="block text-xs font-normal text-sindoor" title={o.refundReason ?? ''}>− {inr(o.refundedPaise)} refunded</span>}
                    {o.paymentMethod && <span className="block text-xs font-normal uppercase text-ink-soft">{o.paymentMethod}</span>}
                    {(o.discountPaise > 0 || o.couponCode) && (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-normal text-ink-soft">
                        {o.discountPaise > 0 && <span className="whitespace-nowrap">−{inr(o.discountPaise)} discount</span>}
                        {o.couponCode && <Badge tone="info">{o.couponCode}</Badge>}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-ink-soft">{dateTime(o.paidAt ?? o.createdAt)}</td>
                  <td>
                    <Badge tone={TONE[o.status]}>{LABEL[o.status]}</Badge>
                  </td>
                  <td className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      {o.status === 'created' && <CancelOrder id={o.id} />}
                      {o.status === 'paid' && <ResendReceipt id={o.id} />}
                      {o.status === 'paid' && o.provider !== 'admin' && <RefundButton order={o} />}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
            <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
          </>
        )}
      </section>
      {data && <p className="mt-3 text-sm text-ink-soft">{num(data.total)} orders</p>}
      {open && <OrderDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Owners only: sends money back through Razorpay (UPI refunds usually land within 2 days). */
function RefundButton({ order }: { order: OrderRow }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const left = order.amountPaise - order.refundedPaise;
  const [amount, setAmount] = useState(String(left / 100));
  const [reason, setReason] = useState('');
  const [revoke, setRevoke] = useState(false);
  const [busy, setBusy] = useState(false);
  const owner = !me?.adminScopes?.length || me.adminScopes.includes('owner');
  if (!owner || left <= 0) return null;
  const paise = Math.round(Number(amount) * 100);
  const full = paise === left;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!(await confirmDialog(`Refund ${inr(paise)} to ${order.userEmail ?? 'the customer'}? This sends real money back and cannot be undone.`))) return;
    setBusy(true);
    try {
      const r = await api<{ refundId: string }>(`/admin/orders/${order.id}/refund`, { method: 'POST', json: { amountPaise: paise, reason, revokeAccess: full && revoke } });
      toast.success(`Refund started (${r.refundId}). The customer was emailed.`);
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Refund failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="line" className="h-8 px-3" onClick={() => setOpen(true)}>
        Refund
      </Button>
      {open && (
        <Dialog open onClose={() => setOpen(false)} title="Refund this order">
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
            <p className="text-sm text-ink-soft">
              {PRODUCTS[order.productCode as ProductCode]?.name ?? order.productCode} · {order.eventTitle ?? 'Invitation'} · paid {inr(order.amountPaise)}
              {order.refundedPaise > 0 && `, ${inr(order.refundedPaise)} already refunded`}
            </p>
            <Field label="Amount (₹)" hint={`Up to ${inr(left)}`}>
              {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} max={left / 100} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />}
            </Field>
            <Field label="Reason" hint="Kept with the order and in the admin log">
              {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} minLength={3} maxLength={200} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Event cancelled, render failed" />}
            </Field>
            {full && (
              <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
                <span>
                  Also remove what it unlocked
                  <span className="block text-xs text-ink-soft">Watermark returns, premium site features switch off</span>
                </span>
                <Toggle checked={revoke} onChange={setRevoke} label="Remove access" />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="line" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" loading={busy} disabled={!paise || paise > left}>
                Refund {paise ? inr(paise) : ''}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

/** "I paid but nothing unlocked": asks Razorpay, and unlocks the plan if the money is there. */
function CheckOrder({ id }: { id: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="line"
      className="h-8 px-3"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await api<{ paid: boolean }>(`/admin/orders/${id}/check`, { method: 'POST' });
          if (r.paid) toast.success('Razorpay has the payment. The plan is unlocked.');
          else toast.info('Razorpay has no payment for this order.');
          void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
          void qc.invalidateQueries({ queryKey: ['admin', 'order', id] });
        } catch (e) {
          toast.error(e instanceof ApiError ? e.message : 'Could not check it');
        } finally {
          setBusy(false);
        }
      }}
    >
      Check with Razorpay
    </Button>
  );
}

/** Unpaid checkout the customer abandoned: close it so it stops counting and gets no reminder. */
function CancelOrder({ id }: { id: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="quiet"
      className="h-8 px-3"
      loading={busy}
      onClick={async () => {
        if (!(await confirmDialog('Close this unpaid checkout? The customer can always start a new one.'))) return;
        setBusy(true);
        try {
          await api(`/admin/orders/${id}/cancel`, { method: 'POST' });
          toast.success('Checkout closed');
          void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
        } catch (e) {
          toast.error(e instanceof ApiError ? e.message : 'Could not close it');
        } finally {
          setBusy(false);
        }
      }}
    >
      Cancel
    </Button>
  );
}

interface OrderDetail {
  order: Record<string, string | number | null> & { id: string; event_id: string; user_id: string; status: OrderRow['status'] };
  unlocked: Array<{ feature: string; credits: number }>;
  designerEarning: { amountPaise: number; status: string } | null;
}

/** A chargeback, in words that say what to do about it. */
const DISPUTE: Record<string, string> = {
  open: "The customer's bank wants this money back. Accept it or send evidence in the Razorpay dashboard. Do not also refund it here unless Razorpay asks for it.",
  under_review: 'Disputed: the bank is looking at the evidence. Do not refund it here meanwhile.',
  won: 'Disputed, and decided in your favour.',
  lost: 'Dispute lost: Razorpay gave the money back to the customer. The plan is still unlocked.',
  closed: 'Disputed, and closed.',
};

function OrderDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isError, refetch } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => api<OrderDetail>(`/admin/orders/${id}`) });
  const [invite, setInvite] = useState<string | null>(null);
  const o = data?.order;
  const n = (k: string) => Number(o?.[k] ?? 0);
  return (
    <Drawer title="Order" onClose={onClose}>
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : !o ? (
        <Skeleton className="m-5 h-40" />
      ) : (
        <>
          <div className="p-5">
            <p className="text-xl">{PRODUCTS[o.product_code as ProductCode]?.name ?? String(o.product_code)}</p>
            <p className="text-sm text-ink-soft">
              <Link href={`/admin/users?user=${o.user_id}`} className="underline underline-offset-4">
                {String(o.userName ?? o.userEmail ?? 'Customer')}
              </Link>
              {o.eventTitle ? (
                <>
                  {' · '}
                  <button type="button" className="underline underline-offset-4" onClick={() => setInvite(o.event_id)}>
                    {String(o.eventTitle)}
                  </button>
                </>
              ) : null}
            </p>
            <div className="mt-2">
              <Badge tone={TONE[o.status]}>{LABEL[o.status]}</Badge>
            </div>
            {o.dispute_status ? (
              <p className={`mt-4 rounded-lg px-3 py-2.5 text-sm ${['open', 'lost'].includes(String(o.dispute_status)) ? 'bg-sindoor/10 text-sindoor' : 'bg-ink/[0.06]'}`}>
                {DISPUTE[String(o.dispute_status)] ?? `Disputed: ${statusWord(String(o.dispute_status))}`}
                {o.dispute_status === 'open' && o.dispute_due_at ? ` Answer by ${dateTime(String(o.dispute_due_at))}.` : ''}
                {o.dispute_reason ? ` Reason: ${statusWord(String(o.dispute_reason))}.` : ''}
              </p>
            ) : null}
          </div>
          <div className="px-5 pb-4">
            <Facts
              rows={[
                ['Charged', inr(n('amount_paise'))],
                ['List price', o.list_price_paise != null ? inr(n('list_price_paise')) : '—'],
                ['Discount', n('discount_paise') ? inr(n('discount_paise')) : '—'],
                ['Coupon', String(o.coupon_code ?? '—')],
                ['Refunded', n('refunded_paise') ? inr(n('refunded_paise')) : '—'],
                ['Method', String(o.payment_method ?? '—').toUpperCase()],
                ['Created', dateTime(String(o.created_at))],
                ['Paid', o.paid_at ? dateTime(String(o.paid_at)) : '—'],
                ['Gateway', statusWord(String(o.provider))],
              ]}
            />
          </div>
          <Section title="References">
            <dl className="grid gap-1 font-mono text-xs">
              <div>Order: {o.id}</div>
              {o.provider_order_id && <div>Gateway order: {String(o.provider_order_id)}</div>}
              {o.provider_payment_id && <div>Payment: {String(o.provider_payment_id)}</div>}
              {o.refund_id && <div>Refund: {String(o.refund_id)}</div>}
              {o.refund_reason && <div className="font-sans">Refund reason: {String(o.refund_reason)}</div>}
              {o.refund_status === 'failed' && <div className="font-sans text-sindoor">The last refund failed at the bank. The customer does not have the money.</div>}
              {o.failure_reason && <div className="font-sans">Last try declined: {String(o.failure_reason)}</div>}
            </dl>
          </Section>
          <Section title="What it unlocked">
            {data.unlocked.length ? (
              <ul className="flex flex-wrap gap-2 text-xs">
                {data.unlocked.map((u) => (
                  <li key={u.feature} className="rounded-[var(--radius-control)] border border-ink/15 px-2.5 py-1">
                    {FEATURE_LABEL[u.feature] ?? statusWord(u.feature)}
                    {u.credits > 0 ? ` · ${u.credits}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">{o.status === 'paid' ? 'Nothing is linked to this order (access may have been removed).' : 'Nothing: the order was not paid.'}</p>
            )}
            {data.designerEarning && (
              <p className="mt-3 text-sm text-ink-soft">
                Designer share: {inr(data.designerEarning.amountPaise)} ({data.designerEarning.status})
              </p>
            )}
          </Section>
          <Section title="Actions">
            <div className="flex flex-wrap gap-2">
              {(o.status === 'created' || o.status === 'failed') && o.provider_order_id && <CheckOrder id={o.id} />}
              {o.status === 'created' && <CancelOrder id={o.id} />}
              {o.status === 'paid' && <ResendReceipt id={o.id} />}
              {o.status === 'paid' && (
                <RefundButton
                  order={{
                    id: o.id,
                    productCode: String(o.product_code),
                    amountPaise: n('amount_paise'),
                    refundedPaise: n('refunded_paise'),
                    userEmail: (o.userEmail as string | null) ?? null,
                    eventTitle: (o.eventTitle as string | null) ?? null,
                  } as OrderRow}
                />
              )}
            </div>
          </Section>
        </>
      )}
      {invite && <InvitationDrawer id={invite} onClose={() => setInvite(null)} />}
    </Drawer>
  );
}
