import { customPlans, planOwned, type PricedProduct, type PricedProducts, type ProductCode } from '@cardai/shared';

const ORDER: ProductCode[] = ['combo', 'website', 'website_royale', 'royale_upgrade', 'card', 'video', 'ai_clip', 'ai_backgrounds', 'site_year', 'print'];

/** Hide offers that don't apply to this invitation (e.g. the Royale upgrade before Premium). */
function applies(code: string, features: readonly string[]) {
  const premium = features.includes('website_premium');
  const royale = features.includes('website_royale');
  if (code === 'royale_upgrade') return premium && !royale;
  if (code === 'website_royale') return !premium || royale;
  if (code === 'website') return !royale;
  return true;
}

/**
 * Plans on sale for an invitation: admin-made plans first (usually the campaign bundle), then the
 * built-in ones, then admin-made add-ons. What is already unlocked goes last.
 */
export function plansFor(products: PricedProducts, features: readonly string[]): PricedProduct[] {
  return [...customPlans(products, 'plan'), ...ORDER.filter((c) => applies(c, features)).map((c) => products[c]), ...customPlans(products, 'addon')]
    .filter((p): p is PricedProduct => Boolean(p) && !p!.disabled)
    .sort((a, b) => Number(planOwned(a, features)) - Number(planOwned(b, features)));
}

/** The checkout page for a plan. */
export function checkoutHref(eventId: string, plan: string, coupon?: string | null) {
  return `/dashboard/checkout?${new URLSearchParams({ event: eventId, plan, ...(coupon ? { coupon } : {}) })}`;
}
