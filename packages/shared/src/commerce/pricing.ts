import { PRODUCT_CODES, PRODUCTS, type Feature, type PlanPlacement, type ProductCode } from '../constants/products.js';
import type { DesignVisibilityDto, PricedProduct, PricedProducts, SaleDto } from '../schemas/admin.js';

/*
 * Live prices, sales, coupons and design visibility: plain functions with no zod, kept apart from
 * schemas/admin.ts so browser bundles that only need them (price tags, the site-wide offers bar)
 * do not download zod and every admin schema.
 */

export const EMPTY_DESIGN_VISIBILITY: DesignVisibilityDto = {
  hiddenTemplates: [],
  hiddenDesigns: [],
  hiddenShowcase: [],
  featuredDesigns: [],
};

/** Applies admin visibility to a list of design packs: hidden removed, featured first, order otherwise kept. */

export function visibleDesigns<T extends { id: string }>(
  list: readonly T[],
  v: DesignVisibilityDto | undefined,
  surface: 'picker' | 'showcase',
): T[] {
  if (!v) return [...list];

  const hidden = new Set(
    surface === 'showcase' ? [...v.hiddenDesigns, ...v.hiddenShowcase] : v.hiddenDesigns,
  );

  const featured = new Set(v.featuredDesigns);

  const kept = list.filter((d) => !hidden.has(d.id));

  return [...kept.filter((d) => featured.has(d.id)), ...kept.filter((d) => !featured.has(d.id))];
}

export function saleApplies(sale: Pick<SaleDto, 'productCodes'>, code: string): boolean {
  return sale.productCodes.length === 0 || sale.productCodes.includes(code);
}

/** Built-in plans shown as main cards; the rest are add-ons. */
const BUILTIN_PLACEMENT: Record<ProductCode, PlanPlacement> = {
  card: 'plan',
  video: 'plan',
  website: 'plan',
  website_royale: 'plan',
  combo: 'plan',
  royale_upgrade: 'addon',
  ai_clip: 'addon',
  print: 'addon',
  ai_backgrounds: 'addon',
  site_year: 'addon',
};

/** Admin-made plans of one placement that are on sale, in the admin's order. */
export function customPlans(products: Record<string, PricedProduct>, placement: PlanPlacement): PricedProduct[] {
  return Object.values(products)
    .filter((p) => p.custom && !p.disabled && p.placement === placement)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.pricePaise - b.pricePaise);
}

/** Single source of truth for what a product costs right now (API checkout + web display). */

export interface PlanOverride {
  pricePaise: number | null;

  mrpPaise: number | null;

  name?: string | null;

  description?: string | null;

  highlight?: boolean | null;

  disabled?: boolean;
}

/** An admin-made plan as stored (prices in paise; inactive = off sale). */
export interface CustomPlan {
  code: string;
  name: string;
  description: string;
  pricePaise: number;
  mrpPaise: number | null;
  features: Feature[];
  credits: Partial<Record<Feature, number>>;
  placement: PlanPlacement;
  highlight: boolean;
  active: boolean;
  sortOrder: number;
}

type SaleLike = Pick<SaleDto, 'id' | 'name' | 'percentOff' | 'productCodes'> | null;

function applySale(code: string, base: number, mrp: number | undefined, sale: SaleLike) {
  const onSale = sale && saleApplies(sale, code);
  const price = onSale ? Math.max(100, Math.round((base * (100 - sale.percentOff)) / 100 / 100) * 100) : base;
  return {
    basePricePaise: base,
    pricePaise: price,
    // Kept for the admin dashboard; customer-facing prices strike through `wasPaise` only.
    mrpPaise: mrp ?? (onSale ? base : undefined),
    ...(onSale && price < base ? { wasPaise: base } : {}),
    ...(onSale ? { sale: { id: sale.id, name: sale.name, percentOff: sale.percentOff } } : {}),
  };
}

export function priceProducts(
  overrides: Partial<Record<string, PlanOverride>>,

  sale: SaleLike,

  custom: readonly CustomPlan[] = [],
): PricedProducts {
  const out = {} as PricedProducts;

  for (const code of PRODUCT_CODES) {
    const p = PRODUCTS[code];

    const o = overrides[code];

    const base = o?.pricePaise ?? p.pricePaise;

    const mrp = o?.mrpPaise ?? p.mrpPaise;

    out[code] = {
      ...p,

      ...(o?.name ? { name: o.name } : {}),

      ...(o?.description ? { description: o.description } : {}),

      ...(o?.highlight != null ? { highlight: o.highlight } : {}),

      ...(o?.disabled ? { disabled: true } : {}),

      placement: BUILTIN_PLACEMENT[code],

      ...applySale(code, base, mrp, sale),
    };
  }

  for (const c of custom) {
    out[c.code] = {
      code: c.code,
      name: c.name,
      description: c.description,
      features: c.features,
      ...(Object.keys(c.credits).length ? { credits: c.credits } : {}),
      ...(c.highlight ? { highlight: true } : {}),
      ...(c.active ? {} : { disabled: true }),
      custom: true,
      placement: c.placement,
      sortOrder: c.sortOrder,
      ...applySale(c.code, c.pricePaise, c.mrpPaise ?? undefined, sale),
    };
  }

  return out;
}

/** Discount (paise) a coupon gives on a price; never brings the price below ₹1. */

export function couponDiscount(
  c: { kind: 'percent' | 'flat'; value: number },
  pricePaise: number,
): number {
  // Whole rupees only: customers should never see ₹1,079.10.

  const raw =
    Math.round((c.kind === 'percent' ? (pricePaise * c.value) / 100 : c.value) / 100) * 100;

  return Math.max(0, Math.min(raw, pricePaise - 100));
}
