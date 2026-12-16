'use client';

import { formatINR, planOwned, type CouponQuotesDto, type EventDto } from '@cardai/shared';
import { clsx } from 'clsx';
import { Check, ShieldCheck, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { CouponField } from '@/features/checkout/coupon-field';
import { checkoutHref, plansFor } from '@/features/checkout/plans';
import { useOffers, useProducts } from '@/lib/offers';
import { track } from '@/lib/track';
import { Panel, StatusPill } from './panel-ui';

/** Every plan for this invitation; buying one happens on the checkout page. */
export function UpgradePanel({ event }: { event: EventDto }) {
  const t = useTranslations('upgrade');
  const tc = useTranslations('checkout');
  const { data: offers } = useOffers();
  const plans = plansFor(useProducts(), event.features);
  const [coupon, setCoupon] = useState<CouponQuotesDto | null>(null);
  useEffect(() => {
    track('upgrade_view', { props: { eventId: event.id } });
  }, [event.id]);

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t('title')}
        description={t('body')}
        footer={
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <ShieldCheck className="size-4 text-leaf" aria-hidden />
            {t('secure')}
          </p>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {offers?.sale ? (
            <StatusPill tone="gold">
              <Tag className="size-3.5" aria-hidden />{' '}
              {t('saleOff', { name: offers.sale.name, percent: offers.sale.percentOff })}
            </StatusPill>
          ) : (
            <span />
          )}
          <div className="w-full sm:max-w-sm">
            <CouponField coupon={coupon} onChange={setCoupon} />
          </div>
        </div>
      </Panel>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => {
            const code = p.code;
            const q = coupon?.quotes[code];
            const pay = q ? q.totalPaise : p.pricePaise;
            const was = q ? p.pricePaise : p.wasPaise;
            const save = was && was > pay ? Math.round((1 - pay / was) * 100) : 0;
            const owned = planOwned(p, event.features);
            const hl = p.highlight && !owned;
            return (
              <li
                key={code}
                className={clsx(
                  'flex flex-col rounded-[var(--radius-card)] border p-5',
                  hl
                    ? 'border-brand bg-brand text-white sm:col-span-full sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 sm:p-6'
                    : 'border-ink/10 bg-surface',
                )}
              >
                <div className={clsx('flex items-start gap-2', hl ? 'justify-between sm:items-center sm:justify-start' : 'justify-between')}>
                  <h3 className={clsx('font-medium', hl ? 'text-lg' : 'text-base')}>{p.name}</h3>
                  {owned ? (
                    <StatusPill tone="leaf">{t('unlocked')}</StatusPill>
                  ) : hl ? (
                    <span className="whitespace-nowrap rounded-full bg-marigold px-2.5 py-0.5 text-xs font-medium text-[#1a1300]">
                      {t('bestValue')}
                    </span>
                  ) : (
                    save > 0 && (
                      <span className="rounded-md bg-leaf/10 px-2 py-0.5 text-xs font-medium text-leaf">
                        {t('saveN', { n: save })}
                      </span>
                    )
                  )}
                </div>
                <p className={clsx('mt-3 flex flex-wrap items-baseline gap-2', hl && 'sm:col-start-2 sm:row-start-1 sm:mt-0 sm:justify-end')}>
                  <span className="font-display text-3xl leading-none">{formatINR(pay)}</span>
                  {was && was > pay && <s className="text-sm opacity-60">{formatINR(was)}</s>}
                  {q && (
                    <span className="rounded-md bg-leaf px-2 py-0.5 text-xs font-medium text-white dark:text-black">
                      {q.code}
                    </span>
                  )}
                </p>
                <p
                  className={clsx('mt-3 text-[0.9375rem]', hl ? 'max-w-xl text-white/85' : 'text-ink-soft')}
                >
                  {p.description}
                </p>
                <div className={clsx('mt-auto pt-5', hl && 'sm:min-w-44 sm:self-end sm:pt-3')}>
                  {owned ? (
                    <p className="flex items-center gap-2 text-sm font-medium text-leaf">
                      <Check className="size-4" /> {t('already')}
                    </p>
                  ) : (
                    <ButtonLink
                      href={checkoutHref(event.id, code, q ? coupon!.code : null)}
                      variant={hl ? 'solid' : 'line'}
                      className={clsx('w-full', hl && '!bg-white !text-black hover:!bg-white/90')}
                    >
                      {tc('buy')}
                    </ButtonLink>
                  )}
                  {code === 'ai_clip' && event.credits.ai_clip ? (
                    <p className="mt-2 text-sm">{t('clipCredits', { n: event.credits.ai_clip })}</p>
                  ) : null}
                  {code === 'site_year' && event.credits.site_extra_year ? (
                    <p className="mt-2 text-sm">
                      {t('extraYears', { n: event.credits.site_extra_year })}
                    </p>
                  ) : null}
                  {code === 'ai_backgrounds' && event.credits.ai_background ? (
                    <p className="mt-2 text-sm">
                      {t('bgCredits', { n: event.credits.ai_background })}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
      </ul>
    </div>
  );
}
