import { builtinPlanDef, type Feature, type PlanDef } from '@cardai/shared';

type EntitlementRow = { feature: Feature; credits: number; orderId: string | null };
export type RevocationStep = { feature: Feature; action: 'delete' } | { feature: Feature; action: 'update'; credits: number; orderId: string | null };

type PlanSnapshot = { name: string; features: string[]; credits?: Record<string, number> };
export type SoldOrder = { id: string; productCode: string; planSnapshot?: PlanSnapshot | null };

/** What an order unlocked: its stored snapshot, else the built-in plan (orders before snapshots). */
export function soldPlan(o: Omit<SoldOrder, 'id'>): PlanDef | undefined {
  return (o.planSnapshot as PlanDef | null | undefined) ?? builtinPlanDef(o.productCode);
}

/**
 * What a full refund of `refunded` takes back from the event's entitlement rows:
 * - its credits come off the shared row (never below zero);
 * - a feature is removed only when no other paid order of the event grants it and the row is not
 *   an admin grant (`order_id` null; a purchase on top of a grant keeps it null);
 * - a kept row that pointed at the refunded order is re-pointed at an order that still grants it.
 */
export function revocationPlan(refunded: SoldOrder, otherPaid: SoldOrder[], rows: EntitlementRow[]): RevocationStep[] {
  const product = soldPlan(refunded);
  const steps: RevocationStep[] = [];
  if (!product) return steps;
  for (const feature of product.features) {
    const row = rows.find((r) => r.feature === feature);
    if (!row) continue;
    const stillGranted = otherPaid.filter((o) => soldPlan(o)?.features.includes(feature));
    const credits = Math.max(0, row.credits - (product.credits?.[feature] ?? 0));
    const adminGrant = row.orderId === null;
    if (!stillGranted.length && !adminGrant && credits === 0) {
      steps.push({ feature, action: 'delete' });
      continue;
    }
    const orderId = row.orderId === refunded.id ? (stillGranted[0]?.id ?? null) : row.orderId;
    if (credits !== row.credits || orderId !== row.orderId) steps.push({ feature, action: 'update', credits, orderId });
  }
  return steps;
}
