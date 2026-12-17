'use client';

import { formatINR } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowUpRight, Printer } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { StatGrid } from '@/components/ui/stats';
import { OrdersTabs } from '@/features/checkout/payments-list';
import { StatusPill, type Tone } from '@/features/event/panel-ui';
import { api } from '@/lib/api';

interface PrintOrder {
  id: string;
  eventId: string;
  quantity: number;
  paperType: string;
  status: 'requested' | 'quoted' | 'confirmed' | 'printing' | 'shipped' | 'delivered' | 'cancelled';
  quotePaise: number | null;
  createdAt: string;
}

const STATUS: Record<PrintOrder['status'], { label: string; tone: Tone }> = {
  requested: { label: 'Awaiting quote', tone: 'muted' },
  quoted: { label: 'Quote ready', tone: 'gold' },
  confirmed: { label: 'Confirmed', tone: 'primary' },
  printing: { label: 'Printing', tone: 'primary' },
  shipped: { label: 'Shipped', tone: 'primary' },
  delivered: { label: 'Delivered', tone: 'leaf' },
  cancelled: { label: 'Cancelled', tone: 'sindoor' },
};

/** The journey of a print order, shown as a thin tracker under each row. */
const STAGES = ['requested', 'quoted', 'confirmed', 'printing', 'shipped', 'delivered'] as const;
const STAGE_LABEL: Record<(typeof STAGES)[number], string> = {
  requested: 'Requested',
  quoted: 'Quoted',
  confirmed: 'Confirmed',
  printing: 'Printing',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Printed-card orders placed from any invitation's Print tab. */
export default function OrdersPage() {
  const t = useTranslations('nav');
  const { data, isLoading, refetch } = useQuery({ queryKey: ['print-orders'], queryFn: () => api<PrintOrder[]>('/print/orders') });

  const open = data?.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length ?? 0;
  const delivered = data?.filter((o) => o.status === 'delivered').length ?? 0;
  const cards = data?.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + o.quantity, 0) ?? 0;

  return (
    <div className="animate-fade-up">
      <h1 className="page-title">{t('ordersShort')}</h1>
      <OrdersTabs />
      <p className="mt-6 max-w-2xl text-ink-soft">Printed cards you ordered from a partner press, newest first.</p>

      {isLoading && (
        <div className="mt-8 flex flex-col gap-2" aria-busy>
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-24" />
          ))}
        </div>
      )}

      {!isLoading && !data && <LoadError className="mt-8" onRetry={refetch} />}

      {data && data.length === 0 && (
        <div className="mt-8 flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink/15 px-6 py-16 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-ink/[0.07] text-primary">
            <Printer className="size-[1.1rem]" strokeWidth={1.6} aria-hidden />
          </span>
          <p className="mt-5 text-lg">No print orders yet</p>
          <p className="mt-1.5 max-w-sm text-sm text-ink-soft">Open an invitation and use its Print tab to order printed cards of the same design, delivered to your door.</p>
          <ButtonLink href="/dashboard" variant="line" size="sm" className="press mt-6">
            Go to invitations
          </ButtonLink>
        </div>
      )}

      {data && data.length > 0 && (
        <>
          <StatGrid
            className="mt-8"
            items={[
              { label: 'In progress', value: open },
              { label: 'Delivered', value: delivered },
              { label: 'Cards ordered', value: cards },
            ]}
          />

          <ul className="mt-6 divide-y divide-ink/10 overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
            {data.map((o) => {
              const s = STATUS[o.status];
              const at = o.status === 'cancelled' ? -1 : STAGES.indexOf(o.status);
              return (
                <li key={o.id}>
                  <Link href={`/dashboard/events/${o.eventId}?tab=print`} className="group block px-5 py-5 transition-colors hover:bg-ink/[0.025] sm:px-6">
                    <div className="flex items-start gap-x-6 gap-y-3 max-sm:flex-col">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-ink-soft">
                          #{o.id.slice(0, 8)} · {fmtDate(o.createdAt)}
                        </p>
                        <p className="mt-1.5 text-[0.9375rem]">
                          {o.quantity.toLocaleString('en-IN')} cards <span className="text-ink-soft">on {o.paperType}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
                        <span className="max-sm:flex max-sm:items-baseline max-sm:gap-2 sm:text-right">
                          <span className="block text-xs text-ink-soft">Quote</span>
                          <span className="font-display text-lg">{o.quotePaise != null ? formatINR(o.quotePaise) : '–'}</span>
                        </span>
                        <StatusPill tone={s.tone}>{s.label}</StatusPill>
                        <ArrowUpRight
                          className="size-4 text-ink-soft transition-transform duration-300 ease-[var(--ease-out-quint)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink max-sm:hidden"
                          aria-hidden
                        />
                      </div>
                    </div>

                    {o.status !== 'cancelled' && (
                      <ol className="mt-4 grid grid-cols-6 gap-0.5 sm:gap-1" aria-label={`Order progress: ${s.label}`}>
                        {STAGES.map((st, i) => (
                          <li key={st} className="min-w-0">
                            <span className={clsx('block h-1.5 rounded-full transition-colors', i <= at ? (o.status === 'delivered' ? 'bg-reply-yes' : 'bg-primary') : 'bg-ink/10')} />
                            <span className={clsx('mt-1.5 block truncate text-xs max-sm:hidden', i === at ? 'font-medium text-ink' : 'text-ink-soft')}>
                              {STAGE_LABEL[st]}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
