'use client';

import { FEATURE_LABELS, formatINR, planOwned, type CouponQuotesDto, type Feature, type PricedProduct } from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Check, ChevronDown, ChevronLeft, CircleAlert, Lock, Mail, ReceiptText } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/skeletons';
import { InvitationLoadError } from '@/features/event/invitation-load-error';
import { Panel, StatusPill } from '@/features/event/panel-ui';
import { ApiError } from '@/lib/api';
import { buy, checkoutConflict, loadRazorpay } from '@/lib/checkout';
import { qk, useEvent, useMe } from '@/lib/hooks';
import { useProducts } from '@/lib/offers';
import { track } from '@/lib/track';
import { CouponField, fetchCoupon } from './coupon-field';
import { plansFor } from './plans';
import { PriceLines } from './price-lines';

/** What a plan unlocks, in plain words; packs say how many. */
export function PlanFeatures({ features, credits, className }: { features: readonly string[]; credits?: Partial<Record<string, number>>; className?: string }) {
  return (
    <ul className={clsx('grid gap-x-6 gap-y-2 sm:grid-cols-2', className)}>
      {features.map((f) => (
        <li key={f} className="flex gap-2 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
          <span>
            {credits?.[f] ? `${credits[f]} × ` : ''}
            {FEATURE_LABELS[f as Feature] ?? f}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** `/dashboard/checkout?event=…&plan=…&coupon=…`: one plan, its price, and a button to pay. */
export function CheckoutPage() {
  const t = useTranslations('checkout');
  const tu = useTranslations('upgrade');
  const router = useRouter();
  const search = useSearchParams();
  const qc = useQueryClient();
  const eventId = search.get('event') ?? '';
  const { data: event, isLoading, error, refetch } = useEvent(eventId);
  const { data: me } = useMe();
  const products = useProducts();

  const [picked, setPicked] = useState(search.get('plan'));
  const [choosing, setChoosing] = useState(false);
  const [coupon, setCoupon] = useState<CouponQuotesDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const features = event?.features ?? [];
  const plans = event ? plansFor(products, features) : [];
  const forSale = plans.filter((p) => !planOwned(p, features));
  // A plan from an old link may be gone or bought already: start from the best one left.
  const asked = plans.find((p) => p.code === picked);
  const plan: PricedProduct | undefined = asked ?? forSale[0];
  const owned = plan ? planOwned(plan, features) : false;
  const quote = plan ? coupon?.quotes[plan.code] : undefined;
  const total = plan ? (quote?.totalPaise ?? plan.pricePaise) : 0;

  // Between "saw the plans" and "pressed Pay": once per plan looked at.
  const viewing = plan && !owned ? plan.code : null;
  useEffect(() => {
    if (viewing) track('checkout_view', { props: { product: viewing } });
  }, [viewing]);

  // On a phone the message is in the summary, often below the part on screen.
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice) alert.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [notice]);

  // Ready before the tap, so the payment window opens at once.
  useEffect(() => void loadRazorpay().catch(() => undefined), []);

  // A code from an email link or the plans page is applied on arrival.
  const linkCoupon = useRef(search.get('coupon'));
  useEffect(() => {
    const code = linkCoupon.current;
    linkCoupon.current = null;
    if (code) void fetchCoupon(code).then(setCoupon, (err: Error) => setNotice(err instanceof ApiError ? err.message : null));
  }, []);

  // The address keeps the choice, so a refresh or the back button returns to the same checkout.
  const remember = (next: { plan?: string; coupon?: string | null }) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
      else q.delete(k);
    window.history.replaceState(null, '', `?${q}`);
  };
  const pick = (code: string) => {
    setPicked(code);
    setChoosing(false);
    setNotice(null);
    remember({ plan: code });
  };
  const changeCoupon = (c: CouponQuotesDto | null) => {
    setCoupon(c);
    setNotice(null);
    remember({ coupon: c?.code ?? null });
  };

  async function pay() {
    if (!plan || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const r = await buy(eventId, plan.code, { couponCode: quote ? coupon!.code : undefined, expectedPaise: total });
      if (r.status === 'dismissed') {
        setNotice(r.reason ? `${r.reason} ${t('tryOther')}` : t('notCompleted'));
        return;
      }
      void qc.invalidateQueries({ queryKey: qk.events });
      router.replace(`/dashboard/payments/${r.orderId}?new=1`);
    } catch (err) {
      setNotice((err as Error).message);
      if (checkoutConflict(err)?.reason === 'price_changed') {
        await qc.invalidateQueries({ queryKey: qk.offers });
        if (coupon) setCoupon(await fetchCoupon(coupon.code).catch(() => null));
      }
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <PageSkeleton variant="workspace" />;
  if (!event) return <InvitationLoadError error={error} onRetry={refetch} />;

  const back = `/dashboard/events/${event.id}?tab=upgrade`;
  const payButton = (className?: string) => (
    <Button size="lg" className={className} onClick={() => void pay()} loading={busy} disabled={!plan || owned}>
      {!busy && <Lock className="size-4" aria-hidden />}
      {tu('pay', { amount: formatINR(total) })}
    </Button>
  );

  return (
    <>
      <div className="animate-fade-up">
        <Link href={back} className="group inline-flex items-center gap-1.5 text-xs text-ink-soft transition-colors hover:text-ink touch:min-h-9">
          <ChevronLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          {t('back')}
        </Link>
        <h1 className="page-title mt-4">{t('title')}</h1>
        <p className="mt-2 truncate text-ink-soft">{event.title}</p>

        {!plan ? (
          <Panel className="mt-8">
            <p>{t('nothingLeft')}</p>
            <ButtonLink href={`/dashboard/events/${event.id}`} variant="line" size="sm" className="mt-4">
              {t('openInvite')}
            </ButtonLink>
          </Panel>
        ) : (
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
            <div className="flex min-w-0 flex-col gap-6">
              <Panel
                title={t('yourPlan')}
                actions={
                  forSale.length > 1 || (owned && forSale.length > 0) ? (
                    <Button variant="line" size="sm" onClick={() => setChoosing((c) => !c)} aria-expanded={choosing} disabled={busy}>
                      {t('changePlan')}
                      <ChevronDown className={clsx('size-4 transition-transform', choosing && 'rotate-180')} aria-hidden />
                    </Button>
                  ) : undefined
                }
              >
                {choosing ? (
                  <PlanPicker plans={forSale} selected={plan.code} coupon={coupon} onPick={pick} />
                ) : (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h2 className="text-xl">{plan.name}</h2>
                      <PriceTag plan={plan} paise={total} />
                    </div>
                    <p className="mt-1.5 max-w-xl text-[0.9375rem] text-ink-soft">{plan.description}</p>
                    <h3 className="mt-6 text-sm font-medium">{t('includes')}</h3>
                    <PlanFeatures features={plan.features} credits={plan.credits} className="mt-3" />
                  </>
                )}
              </Panel>
            </div>

            <aside className="lg:sticky lg:top-10" aria-label={t('summary')}>
              <Panel title={t('summary')}>
                <PriceLines
                  item={plan.name}
                  basePaise={plan.basePricePaise}
                  sale={plan.sale ? { label: tu('saleOff', { name: plan.sale.name, percent: plan.sale.percentOff }), paise: plan.basePricePaise - plan.pricePaise } : null}
                  coupon={quote ? { code: quote.code, paise: quote.discountPaise } : null}
                  totalPaise={total}
                />
                <div className="mt-5 border-t border-ink/10 pt-5">
                  <CouponField coupon={coupon} onChange={changeCoupon} plan={plan.code} note={coupon && !quote ? t('couponNotPlan', { code: coupon.code }) : null} />
                </div>

                <div role="alert" ref={alert}>
                  {(notice || owned) && (
                    <p className="mt-5 flex gap-2 rounded-lg bg-gold/10 px-3 py-2.5 text-sm">
                      <CircleAlert className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                      {owned ? tu('already') : notice}
                    </p>
                  )}
                </div>

                {payButton('mt-5 w-full max-lg:hidden')}
                <ul className="mt-5 grid gap-2.5 text-[0.8125rem] leading-snug text-ink-soft">
                  <Assurance icon={ReceiptText}>{tu('body')}</Assurance>
                  <Assurance icon={Lock}>{tu('secure')}</Assurance>
                  <Assurance icon={Mail}>{me?.email ? t('receiptTo', { email: me.email }) : t('receiptKept')}</Assurance>
                </ul>
                <p className="mt-5 flex gap-4 border-t border-ink/10 pt-4 text-[0.8125rem] text-ink-soft">
                  <Link href="/refund-policy" target="_blank" className="tap-pad underline underline-offset-4 hover:text-ink">
                    {t('refunds')}
                  </Link>
                  <Link href="/terms" target="_blank" className="tap-pad underline underline-offset-4 hover:text-ink">
                    {t('terms')}
                  </Link>
                </p>
              </Panel>
            </aside>
          </div>
        )}
      </div>

      {/* Phones: the total and the button stay in reach. Outside the animated block, which would hold a fixed bar inside it. */}
      {plan && (
        <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-ink/10 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <p className="min-w-0">
            <span className="block truncate text-xs text-ink-soft">{plan.name}</span>
            <span className="font-display text-xl">{formatINR(total)}</span>
          </p>
          {payButton()}
        </div>
      )}
    </>
  );
}

function Assurance({ icon: Icon, children }: { icon: typeof Lock; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <Icon className="mt-px size-4 shrink-0" strokeWidth={1.6} aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </li>
  );
}

/** Price with the higher one struck through, only while a sale or a coupon really lowers it. */
function PriceTag({ plan, paise }: { plan: PricedProduct; paise: number }) {
  return (
    <p className="flex items-baseline gap-2 whitespace-nowrap">
      {plan.basePricePaise > paise && <s className="text-sm text-ink-soft">{formatINR(plan.basePricePaise)}</s>}
      <span className="font-display text-xl">{formatINR(paise)}</span>
    </p>
  );
}

function PlanPicker({ plans, selected, coupon, onPick }: { plans: PricedProduct[]; selected: string; coupon: CouponQuotesDto | null; onPick: (code: string) => void }) {
  const t = useTranslations('checkout');
  const tu = useTranslations('upgrade');
  return (
    <ul className="flex flex-col gap-2" aria-label={t('changePlan')}>
      {plans.map((p) => (
        <li key={p.code}>
          <button
            type="button"
            aria-pressed={p.code === selected}
            onClick={() => onPick(p.code)}
            className="flex w-full items-start gap-3 rounded-lg border border-ink/10 p-4 text-left transition-colors hover:border-ink/30 aria-pressed:border-primary aria-pressed:bg-primary/[0.06]"
          >
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {p.name}
                {p.highlight && <StatusPill tone="gold">{tu('bestValue')}</StatusPill>}
              </span>
              <span className="mt-1 block text-sm text-ink-soft">{p.description}</span>
            </span>
            <PriceTag plan={p} paise={coupon?.quotes[p.code]?.totalPaise ?? p.pricePaise} />
          </button>
        </li>
      ))}
    </ul>
  );
}
