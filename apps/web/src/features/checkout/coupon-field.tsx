'use client';

import type { CouponQuotesDto } from '@cardai/shared';
import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { track } from '@/lib/track';

/** Checks a code against every plan on sale. With `plan`, it must also work on that plan. */
export const fetchCoupon = (code: string, plan?: string) => api<CouponQuotesDto>('/offers/coupon/quotes', { method: 'POST', json: { code, productCode: plan } });

/** Coupon box shared by the plans panel and checkout: type a code, see it applied or why it isn't. */
export function CouponField({ coupon, onChange, plan, note }: { coupon: CouponQuotesDto | null; onChange: (c: CouponQuotesDto | null) => void; plan?: string; note?: string | null }) {
  const t = useTranslations('upgrade');
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    const code = value.trim();
    if (!code || checking) return;
    setChecking(true);
    setError(null);
    try {
      const c = await fetchCoupon(code, plan);
      track('coupon_applied', { props: { code: c.code } });
      onChange(c);
      setValue('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('badCoupon'));
    } finally {
      setChecking(false);
    }
  }

  const message = error ?? note;
  return (
    <div className="w-full">
      {coupon ? (
        <p className="flex min-h-10 items-center gap-2 rounded-lg border border-leaf/40 bg-leaf/10 px-3 text-sm font-medium text-leaf">
          <Check className="size-4 shrink-0" aria-hidden /> <span className="min-w-0 truncate">{t('applied', { code: coupon.code })}</span>
          <button type="button" onClick={() => onChange(null)} aria-label={t('removeCoupon')} className="hit -mr-1 ml-auto rounded-md p-1 hover:bg-leaf/15">
            <X className="size-4" aria-hidden />
          </button>
        </p>
      ) : (
        <form onSubmit={(e) => void apply(e)} className="flex items-center gap-2">
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              setError(null);
            }}
            aria-label={t('couponCode')}
            aria-invalid={Boolean(error)}
            placeholder={t('couponCode')}
            maxLength={24}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className={`${controlClass} h-10 min-w-0 flex-1 px-3 text-sm uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal`}
          />
          <Button type="submit" variant="line" loading={checking} disabled={!value.trim()}>
            {t('apply')}
          </Button>
        </form>
      )}
      <p role="status" className={message ? `mt-1.5 text-[0.8125rem] ${error ? 'text-sindoor' : 'text-ink-soft'}` : 'sr-only'}>
        {message}
      </p>
    </div>
  );
}
