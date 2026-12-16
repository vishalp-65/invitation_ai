import type { orders } from '@cardai/db';
import { productName, type PaymentDto, type PaymentState } from '@cardai/shared';
import { soldPlan } from './plans.js';

type OrderRow = typeof orders.$inferSelect;

/** The plan's name as it was sold. */
export const soldName = (o: Pick<OrderRow, 'planSnapshot' | 'productCode'>) => o.planSnapshot?.name ?? productName(o.productCode);

export function paymentState(o: Pick<OrderRow, 'status' | 'failedAt' | 'refundedPaise'>): PaymentState {
  if (o.status === 'refunded') return 'refunded';
  if (o.status === 'paid') return o.refundedPaise > 0 ? 'partly_refunded' : 'paid';
  return o.status === 'failed' || o.failedAt ? 'failed' : 'open';
}

/** An order as its buyer sees it: no gateway order ids, refund claims or admin notes. */
export function paymentDto(o: OrderRow, event: { title: string; deletedAt: Date | null } | undefined): PaymentDto {
  const plan = soldPlan(o);
  const state = paymentState(o);
  const eventExists = Boolean(event && !event.deletedAt);
  return {
    id: o.id,
    eventId: o.eventId,
    eventTitle: eventExists ? event!.title : '',
    eventExists,
    productCode: o.productCode,
    productName: soldName(o),
    features: plan?.features ?? [],
    credits: plan?.credits ?? {},
    state,
    listPricePaise: o.listPricePaise ?? o.amountPaise + o.discountPaise,
    discountPaise: o.discountPaise,
    couponCode: o.couponCode,
    amountPaise: o.amountPaise,
    refundedPaise: o.refundedPaise,
    refundedAt: o.refundedPaise > 0 ? (o.refundedAt?.toISOString() ?? null) : null,
    refundStatus: o.refundStatus,
    method: o.paymentMethod,
    paymentId: o.providerPaymentId,
    failureReason: state === 'failed' ? o.failureReason : null,
    createdAt: o.createdAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
  };
}
