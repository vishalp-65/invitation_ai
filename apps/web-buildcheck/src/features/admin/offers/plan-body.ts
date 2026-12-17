import { type PricedProduct } from '@cardai/shared';

export type PriceRow = PricedProduct & {
  /** null for admin-made plans (nothing in code to reset to). */
  defaults: { name: string; description: string; pricePaise: number; mrpPaise: number | null; highlight: boolean } | null;
  override: { pricePaise: number | null; mrpPaise: number | null; name: string | null; description: string | null; highlight: boolean | null; disabled: boolean } | null;
  stats: { orders: number; revenuePaise: number; orders30: number };
};

/** The full override the API expects, built from what is live now. */
export function planBody(p: PriceRow) {
  return {
    pricePaise: p.override?.pricePaise ?? null,
    mrpPaise: p.override?.mrpPaise ?? null,
    name: p.override?.name ?? null,
    description: p.override?.description ?? null,
    highlight: p.override?.highlight ?? null,
    disabled: p.override?.disabled ?? false,
  };
}

/** An admin-made plan as the API takes it, from what is live now. */
export function customBody(p: PriceRow) {
  return {
    name: p.name,
    description: p.description,
    pricePaise: p.basePricePaise,
    // Live mrpPaise falls back to the pre-sale price during a sale; send only a real MRP.
    mrpPaise: p.mrpPaise && p.mrpPaise !== p.basePricePaise ? p.mrpPaise : null,
    features: p.features,
    credits: p.credits ?? {},
    placement: p.placement ?? 'plan',
    highlight: Boolean(p.highlight),
    active: !p.disabled,
    sortOrder: p.sortOrder ?? 100,
  };
}
