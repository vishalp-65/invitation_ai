'use client';

import { formatINR } from '@cardai/shared';
import { useTranslations } from 'next-intl';

/** How a total comes about, the same way before paying and on the receipt. */
export function PriceLines({
  item,
  basePaise,
  sale,
  coupon,
  totalPaise,
  refundedPaise = 0,
}: {
  item: string;
  basePaise: number;
  sale?: { label: string; paise: number } | null;
  coupon?: { code: string; paise: number } | null;
  totalPaise: number;
  refundedPaise?: number;
}) {
  const t = useTranslations('checkout');
  return (
    <dl className="grid gap-2.5 text-[0.9375rem]">
      <Line label={item} value={formatINR(basePaise)} />
      {sale && sale.paise > 0 && <Line label={sale.label} value={`− ${formatINR(sale.paise)}`} good />}
      {coupon && coupon.paise > 0 && <Line label={t('couponLine', { code: coupon.code })} value={`− ${formatINR(coupon.paise)}`} good />}
      <div className="mt-1.5 flex items-baseline justify-between gap-4 border-t border-ink/10 pt-4">
        <dt className="font-medium">{t('total')}</dt>
        <dd className="font-display text-2xl" aria-live="polite">
          {formatINR(totalPaise)}
        </dd>
      </div>
      {refundedPaise > 0 && <Line label={t('refunded')} value={`− ${formatINR(refundedPaise)}`} />}
    </dl>
  );
}

function Line({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="min-w-0 text-ink-soft [overflow-wrap:anywhere]">{label}</dt>
      <dd className={`shrink-0 tabular-nums ${good ? 'text-leaf' : ''}`}>{value}</dd>
    </div>
  );
}
