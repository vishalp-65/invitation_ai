'use client';

import {
  customPlans,
  formatINR,
  type CouponQuoteDto,
  type EventDto,
  type ProductCode,
} from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Check, ShieldCheck, Tag, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { buy } from '@/lib/checkout';
import { qk } from '@/lib/hooks';
import { useOffers, useProducts } from '@/lib/offers';
import { track } from '@/lib/track';
import { controlClass } from '@/components/ui/field';
import { Panel, StatusPill } from './panel-ui';

const ORDER: ProductCode[] = [
  'combo',
  'website',
  'website_royale',
  'royale_upgrade',
  'card',
  'video',
  'ai_clip',
  'ai_backgrounds',
  'site_year',
  'print',
];

/** Hide offers that don't apply to this invitation (e.g. the Royale upgrade before Premium). */
function visible(code: string, features: string[]) {
  const premium = features.includes('website_premium');
  const royale = features.includes('website_royale');
  if (code === 'royale_upgrade') return premium && !royale;
  if (code === 'website_royale') return !premium || royale;
  if (code === 'website') return !royale;
  return true;
}

export function UpgradePanel({ event }: { event: EventDto }) {
  const qc = useQueryClient();
  const t = useTranslations('upgrade');
  const [busy, setBusy] = useState<string | null>(null);
  const { data: offers } = useOffers();
  const products = useProducts();
  // Admin-made plans first (they are usually the campaign bundle), then add-ons after the built-in ones.
  const codes = [
    ...customPlans(products, 'plan').map((p) => p.code),
    ...ORDER.filter((code) => visible(code, event.features)),
    ...customPlans(products, 'addon').map((p) => p.code),
  ];
  /** Credit packs can be bought again, so they never count as owned. */
  const isOwned = (p: { features: readonly string[]; credits?: unknown }) =>
    !p.credits && p.features.every((f) => event.features.includes(f as never));
  useEffect(() => {
    track('upgrade_view', { props: { eventId: event.id } });
  }, [event.id]);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{
    code: string;
    quotes: Partial<Record<string, CouponQuoteDto>>;
  } | null>(null);
  const [checking, setChecking] = useState(false);

  /** Checks the code against every product shown; it may only apply to some of them. */
  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setChecking(true);
    const results = await Promise.allSettled(
      codes.map((c) =>
        api<CouponQuoteDto>('/offers/coupon/quote', {
          method: 'POST',
          json: { code, productCode: c },
        }).then((q) => [c, q] as const),
      ),
    );
    setChecking(false);
    const quotes = Object.fromEntries(
      results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])),
    );
    if (!Object.keys(quotes).length) {
      const first = results.find((r) => r.status === 'rejected') as
        PromiseRejectedResult | undefined;
      toast.error(first?.reason instanceof ApiError ? first.reason.message : t('badCoupon'));
      return;
    }
    setCoupon({ code, quotes });
    track('coupon_applied', { props: { code } });
    toast.success(t('couponApplied', { code }));
  }

  async function purchase(code: string) {
    setBusy(code);
    try {
      const paid = await buy(event.id, code, coupon?.quotes[code] ? coupon.code : undefined);
      if (paid) {
        toast.success(t('paid'));
        await qc.invalidateQueries({ queryKey: qk.event(event.id) });
        await qc.invalidateQueries({ queryKey: qk.renders(event.id) });
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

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
          <form
            onSubmit={(e) => void applyCoupon(e)}
            className="flex w-full items-center gap-2 sm:max-w-sm"
          >
            {coupon ? (
              <p className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-leaf/40 bg-leaf/10 px-3 text-sm font-medium text-leaf">
                <Check className="size-4" /> {t('applied', { code: coupon.code })}
                <button
                  type="button"
                  onClick={() => setCoupon(null)}
                  aria-label={t('removeCoupon')}
                  className="ml-auto rounded-md p-1 hover:bg-leaf/15"
                >
                  <X className="size-4" />
                </button>
              </p>
            ) : (
              <>
                <label className="sr-only" htmlFor="coupon">
                  {t('couponCode')}
                </label>
                <input
                  id="coupon"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder={t('couponCode')}
                  maxLength={24}
                  className={`${controlClass} h-10 min-w-0 flex-1 px-3 text-sm uppercase tracking-wide`}
                />
                <Button
                  type="submit"
                  variant="line"
                  loading={checking}
                  disabled={!couponInput.trim()}
                >
                  {t('apply')}
                </Button>
              </>
            )}
          </form>
        </div>
      </Panel>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {codes
          .filter((code) => products[code] && !products[code].disabled)
          // What is already unlocked goes last, so the first cards are ones you can buy.
          .sort((a, b) => Number(isOwned(products[a]!)) - Number(isOwned(products[b]!)))
          .map((code) => {
            const p = products[code]!;
            const q = coupon?.quotes[code];
            const pay = q ? q.totalPaise : p.pricePaise;
            const was = q ? p.pricePaise : p.wasPaise;
            const save = was && was > pay ? Math.round((1 - pay / was) * 100) : 0;
            const owned = isOwned(p);
            const hl = p.highlight && !owned;
            return (
              <li
                key={code}
                className={clsx(
                  'flex flex-col rounded-[var(--radius-card)] border p-5',
                  hl
                    ? 'border-brand bg-brand text-white sm:col-span-full sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 sm:p-6'
                    : 'border-ink/10 bg-surface',
                  owned && 'opacity-80',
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
                    <span className="rounded-md bg-leaf px-2 py-0.5 text-xs font-medium text-white">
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
                    <Button
                      variant={hl ? 'solid' : 'line'}
                      className={clsx('w-full', hl && '!bg-white !text-black hover:!bg-white/90')}
                      onClick={() => purchase(code)}
                      loading={busy === code}
                    >
                      {t('pay', { amount: formatINR(pay) })}
                    </Button>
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
