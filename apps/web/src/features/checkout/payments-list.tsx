'use client';

import { formatINR, type PaymentDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, ReceiptText } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { StatusPill, type Tone } from '@/features/event/panel-ui';
import { api } from '@/lib/api';
import { useDateLocale } from '@/lib/use-date-locale';

const TONE: Record<PaymentDto['state'], Tone> = { paid: 'leaf', open: 'gold', failed: 'sindoor', refunded: 'muted', partly_refunded: 'muted' };

/** The two halves of Orders: plans paid for, and printed cards. */
export function OrdersTabs() {
  const t = useTranslations('checkout');
  const tn = useTranslations('nav');
  const path = usePathname();
  const tabs = [
    ['/dashboard/payments', t('payments')],
    ['/dashboard/orders', tn('orders')],
  ] as const;
  return (
    <nav aria-label={tn('ordersShort')} className="mt-6 flex gap-6 border-b border-ink/10">
      {tabs.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? 'page' : undefined}
          className="-mb-px inline-flex h-11 items-center border-b-2 border-transparent text-sm text-ink-soft transition-colors hover:text-ink aria-[current=page]:border-primary aria-[current=page]:text-ink"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Every plan the signed-in person paid for (or tried to), newest first. */
export function PaymentsList() {
  const t = useTranslations('checkout');
  const tn = useTranslations('nav');
  const dateLocale = useDateLocale();
  const { data, isLoading, refetch } = useQuery({ queryKey: ['payments'], queryFn: () => api<{ items: PaymentDto[] }>('/payments/orders'), staleTime: 0 });
  const date = new Intl.DateTimeFormat(dateLocale, { dateStyle: 'medium' });

  return (
    <div className="animate-fade-up">
      <h1 className="page-title">{tn('ordersShort')}</h1>
      <OrdersTabs />

      {isLoading && (
        <div className="mt-6 flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-20" />
          ))}
        </div>
      )}
      {!isLoading && !data && <LoadError className="mt-6" onRetry={refetch} />}

      {data?.items.length === 0 && (
        <div className="mt-6 flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink/15 px-6 py-16 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-primary/12 text-primary">
            <ReceiptText className="size-[1.1rem]" strokeWidth={1.6} aria-hidden />
          </span>
          <p className="mt-5 text-lg">{t('empty')}</p>
          <p className="mt-1.5 max-w-sm text-sm text-ink-soft">{t('emptyHint')}</p>
          <ButtonLink href="/dashboard" variant="line" size="sm" className="mt-6">
            {t('toInvitations')}
          </ButtonLink>
        </div>
      )}

      {data && data.items.length > 0 && (
        <ul className="mt-6 divide-y divide-ink/10 overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
          {data.items.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/payments/${p.id}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/[0.025] sm:px-6">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-medium">{p.productName}</span>
                  <span className="mt-0.5 block truncate text-sm text-ink-soft">
                    {date.format(new Date(p.paidAt ?? p.createdAt))} · {p.eventExists ? p.eventTitle : t('deleted')}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-x-4 gap-y-1.5 max-sm:flex-col max-sm:items-end">
                  <span className="font-display text-lg tabular-nums sm:order-last">{formatINR(p.amountPaise)}</span>
                  <StatusPill tone={TONE[p.state]}>{t(`state_${p.state}`)}</StatusPill>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-soft max-sm:hidden" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
