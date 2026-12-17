'use client';

import { BRAND, formatINR, type PaymentDto } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Check, ChevronLeft, Loader2, Mail, Printer, RotateCcw, Undo2, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button, ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { PageSkeleton } from '@/components/ui/skeletons';
import { Panel } from '@/features/event/panel-ui';
import { api, ApiError } from '@/lib/api';
import { checkPayment } from '@/lib/checkout';
import { qk } from '@/lib/hooks';
import { useDateLocale } from '@/lib/use-date-locale';
import { PlanFeatures } from './checkout-page';
import { checkoutHref } from './plans';
import { PriceLines } from './price-lines';

const METHODS: Record<string, string> = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later' };
/** After paying, keep asking for this long; then say it can take a while and leave a button. */
const WAIT_MS = 2 * 60_000;
const EVERY_MS = 5_000;
/** Not paid as far as we know. 'failed' too: it only says an earlier try was declined, and the one just made may still arrive. */
const unsettled = (p?: PaymentDto) => p?.state === 'open' || p?.state === 'failed';

const LOOK: Record<'waiting' | PaymentDto['state'], { icon: LucideIcon; tone: string }> = {
  waiting: { icon: Loader2, tone: 'bg-primary/12 text-primary [&_svg]:animate-spin' },
  open: { icon: RotateCcw, tone: 'bg-gold/10 text-gold' },
  failed: { icon: X, tone: 'bg-sindoor/10 text-sindoor' },
  paid: { icon: Check, tone: 'bg-leaf/10 text-leaf' },
  partly_refunded: { icon: Undo2, tone: 'bg-ink/[0.06] text-ink-soft' },
  refunded: { icon: Undo2, tone: 'bg-ink/[0.06] text-ink-soft' },
};

/**
 * One payment: the page people land on after paying (`?new=1`, which waits for a slow confirmation),
 * and the receipt they can come back to, print or have emailed.
 */
export function PaymentPage({ id }: { id: string }) {
  const t = useTranslations('checkout');
  const dateLocale = useDateLocale();
  const qc = useQueryClient();
  const fresh = useSearchParams().get('new') === '1';
  const [waitOver, setWaitOver] = useState(!fresh);
  const { data: p, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['payments', id],
    queryFn: () => checkPayment(id),
    refetchInterval: (q) => (!waitOver && unsettled(q.state.data) ? EVERY_MS : false),
  });
  useEffect(() => {
    if (waitOver) return;
    const timer = setTimeout(() => setWaitOver(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, [waitOver]);
  const paid = Boolean(p?.paidAt);
  useEffect(() => {
    // Everything gated by the plan (watermarks, guest links…) is unlocked now.
    if (paid && fresh) void qc.invalidateQueries({ queryKey: qk.events });
  }, [paid, fresh, qc]);

  if (isLoading) return <PageSkeleton variant="list" />;
  if (!p) return <LoadError onRetry={refetch} className={error ? 'mt-8' : undefined} />;

  const look = !waitOver && unsettled(p) ? 'waiting' : p.state;
  const { icon: Icon, tone } = LOOK[look];
  const when = new Intl.DateTimeFormat(dateLocale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(p.paidAt ?? p.createdAt));
  const unpaid = look === 'open' || look === 'failed';

  return (
    <div className="animate-fade-up mx-auto max-w-2xl">
      <Link href="/dashboard/payments" className="group inline-flex items-center gap-1.5 text-xs text-ink-soft transition-colors hover:text-ink touch:min-h-9 print:hidden">
        <ChevronLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        {t('payments')}
      </Link>

      <header className="mt-6 flex flex-col items-center text-center" role="status">
        <span className={clsx('grid size-14 place-items-center rounded-full print:hidden', tone)}>
          <Icon className="size-6" strokeWidth={1.8} aria-hidden />
        </span>
        <h1 className="page-title mt-5">{t(`title_${look}`)}</h1>
        <p className="mt-2 max-w-md text-ink-soft">
          {look === 'paid'
            ? t('body_paid', { plan: p.productName })
            : look === 'refunded' || look === 'partly_refunded'
              ? t('body_refund', { amount: formatINR(p.refundedPaise) })
              : t(look === 'waiting' ? 'body_waiting' : 'body_unpaid')}
        </p>
        {p.failureReason && unpaid && <p className="mt-3 rounded-lg bg-sindoor/10 px-3 py-2 text-sm text-sindoor">{p.failureReason}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2 print:hidden">
          {unpaid && p.eventExists && <ButtonLink href={checkoutHref(p.eventId, p.productCode, p.couponCode)}>{t('tryAgain')}</ButtonLink>}
          {unpaid && (
            <Button variant="line" onClick={() => void refetch()} loading={isFetching}>
              {t('checkAgain')}
            </Button>
          )}
          {!unpaid && look !== 'waiting' && p.eventExists && <ButtonLink href={`/dashboard/events/${p.eventId}`}>{t('openInvite')}</ButtonLink>}
          {paid && <ReceiptButtons id={p.id} />}
        </div>
      </header>

      <Panel
        className="mt-8"
        title={paid ? t('receipt') : t('summary')}
        actions={<span className="text-sm tabular-nums text-ink-soft">#{p.id.slice(0, 8).toUpperCase()}</span>}
        footer={
          <p className="text-sm text-ink-soft">
            {t('help')}{' '}
            <a href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(`Payment ${p.id.slice(0, 8).toUpperCase()}`)}`} className="underline underline-offset-4 hover:text-ink">
              {BRAND.supportEmail}
            </a>
          </p>
        }
      >
        <PriceLines
          item={p.productName}
          basePaise={p.listPricePaise}
          // One line: a sale and a coupon can both be in it.
          sale={{ label: p.couponCode ? `${t('discount')} (${p.couponCode})` : t('discount'), paise: p.discountPaise }}
          totalPaise={p.amountPaise}
          refundedPaise={p.refundedPaise}
        />
        <dl className="mt-6 grid gap-x-6 gap-y-4 border-t border-ink/10 pt-5 text-sm sm:grid-cols-2">
          <Fact label={t('invitation')} value={p.eventExists ? p.eventTitle : t('deleted')} />
          <Fact label={t('date')} value={when} />
          {p.method && <Fact label={t('method')} value={METHODS[p.method] ?? p.method} />}
          {p.paymentId && <Fact label={t('paymentId')} value={p.paymentId} />}
        </dl>
        {paid && p.features.length > 0 && (
          <div className="mt-6 border-t border-ink/10 pt-5">
            <h2 className="text-sm font-medium">{t('includes')}</h2>
            <PlanFeatures features={p.features} credits={p.credits} className="mt-3" />
          </div>
        )}
      </Panel>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function ReceiptButtons({ id }: { id: string }) {
  const t = useTranslations('checkout');
  const [busy, setBusy] = useState(false);
  async function email() {
    setBusy(true);
    try {
      const r = await api<{ to: string }>(`/payments/orders/${id}/receipt`, { method: 'POST' });
      toast.success(t('receiptSent', { email: r.to }));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button variant="line" onClick={() => void email()} loading={busy}>
        {!busy && <Mail className="size-4" aria-hidden />}
        {t('emailReceipt')}
      </Button>
      <Button variant="line" onClick={() => window.print()}>
        <Printer className="size-4" aria-hidden />
        {t('print')}
      </Button>
    </>
  );
}
