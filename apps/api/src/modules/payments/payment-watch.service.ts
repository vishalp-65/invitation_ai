import { orders, sql, type Database } from '@cardai/db';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { DB } from '../../infra/infra.module.js';
import { MailService } from '../mail/mail.service.js';
import { soldName } from './payment-dto.js';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway.js';
import { PaymentsService, REFUND_CLAIM } from './payments.service.js';

const REFUND_CLAIM_STALE_MS = 15 * 60_000;
/** When a claim was taken; a legacy claim without a timestamp counts as long stale. */
export const claimedAt = (refundId: string) => Number(refundId.split(':')[1]) || 0;

/** Orders checked against the gateway per run, a few at a time. */
const OPEN_PER_RUN = 100;
const AT_ONCE = 5;

/**
 * The safety net behind the browser callback and the webhook. Run by the 10-minute health check, so
 * money that arrived is always matched, even when both of those were lost.
 */
@Injectable()
export class PaymentWatchService {
  private readonly logger = new Logger(PaymentWatchService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
  ) {}

  /**
   * Unpaid orders up to 3 days old, checked less often as they age: every 10 minutes at first, then
   * after each further third of their age. Cancelled ones too, since a customer can still pay them.
   */
  async reconcileOpenOrders(): Promise<{ recovered: string[]; failed: number }> {
    if (this.gateway.name === 'disabled') return { recovered: [], failed: 0 };
    const open = await this.db
      .select({ id: orders.id, providerOrderId: orders.providerOrderId, amountPaise: orders.amountPaise })
      .from(orders)
      .where(
        sql`${orders.createdAt} between now() - interval '3 days' and now() - interval '5 minutes'
          and ${orders.status} in ('created', 'failed') and ${orders.providerOrderId} is not null and ${orders.provider} = ${this.gateway.name}
          and (${orders.gatewayCheckedAt} is null or ${orders.gatewayCheckedAt} < now() - greatest(interval '9 minutes', (now() - ${orders.createdAt}) / 3))`,
      )
      .orderBy(sql`${orders.gatewayCheckedAt} asc nulls first`)
      .limit(OPEN_PER_RUN);
    const recovered: string[] = [];
    let failed = 0;
    for (let i = 0; i < open.length; i += AT_ONCE) {
      await Promise.all(
        open.slice(i, i + AT_ONCE).map(async (o) => {
          try {
            if (await this.payments.syncOrder(o)) recovered.push(o.id);
          } catch (err) {
            failed++;
            this.logger.error({ err, orderId: o.id }, 'Could not check an unpaid order with the gateway');
          }
        }),
      );
    }
    return { recovered, failed };
  }

  /**
   * Settles refund claims older than 15 minutes (no answer from the gateway, a crash, or a DB error
   * after it) from the gateway's own refund list, or releases the claim when nothing was refunded.
   */
  async reconcileRefunds(): Promise<{ settled: Array<{ orderId: string; refundedPaise: number; recovered: boolean }>; failed: string[] }> {
    const cutoff = Date.now() - REFUND_CLAIM_STALE_MS;
    const claims = await this.db
      .select()
      .from(orders)
      .where(sql`${orders.refundId} like ${`${REFUND_CLAIM}%`}`)
      .limit(50);
    const settled: Array<{ orderId: string; refundedPaise: number; recovered: boolean }> = [];
    const failed: string[] = [];
    for (const c of claims) {
      if (claimedAt(c.refundId!) > cutoff || !c.providerPaymentId) continue;
      try {
        const done = await this.payments.settleRefunds(c);
        if (done) settled.push(done);
      } catch (err) {
        this.logger.error({ err, orderId: c.id }, 'Refund reconciliation failed');
        failed.push(c.id);
      }
    }
    return { settled, failed };
  }

  /**
   * Refunds the bank was still working on: asks how they ended, about every 6 hours for a month. The
   * webhook says so sooner, when it is set up for refunds.
   */
  async followRefunds(): Promise<void> {
    const open = await this.db
      .select()
      .from(orders)
      .where(
        sql`${orders.refundStatus} = 'pending' and ${orders.provider} = ${this.gateway.name} and ${orders.providerPaymentId} is not null
          and ${orders.refundedAt} between now() - interval '30 days' and now() - interval '1 hour'
          and (${orders.refundId} is null or ${orders.refundId} not like ${`${REFUND_CLAIM}%`})
          and (${orders.gatewayCheckedAt} is null or ${orders.gatewayCheckedAt} < now() - interval '6 hours')`,
      )
      .orderBy(sql`${orders.gatewayCheckedAt} asc nulls first`)
      .limit(50);
    for (const o of open) {
      await this.payments.settleRefunds(o).catch((err: Error) => this.logger.warn({ err, orderId: o.id }, 'Could not check a refund'));
    }
  }

  /**
   * Receipts for payments of the last 2 hours, again: a restart or a queue outage right after a
   * payment loses the first try. The ones that were queued are skipped by their key.
   */
  async ensureReceipts(): Promise<void> {
    const paid = await this.db
      .select()
      .from(orders)
      .where(sql`${orders.status} = 'paid' and ${orders.paidAt} between now() - interval '2 hours' and now() - interval '5 minutes'`)
      .limit(500);
    for (const o of paid) await this.payments.sendReceipt(o);
  }

  /**
   * "Your payment did not go through", 20 minutes after the last declined try, so people who simply
   * try again and succeed never get it. At most one a day per invitation. Orders are marked before
   * sending: a crash skips a mail rather than repeating it.
   */
  async mailFailures(): Promise<number> {
    const res = await this.db.execute(sql`
      update orders o set failure_mailed_at = now()
      from events e
      where e.id = o.event_id and e.deleted_at is null
        and o.status = 'created' and o.failure_mailed_at is null
        and o.failed_at between now() - interval '24 hours' and now() - interval '20 minutes'
        and not exists (select 1 from orders p where p.user_id = o.user_id and p.event_id = o.event_id
                        and ((p.status = 'paid' and p.paid_at >= o.created_at) or p.failure_mailed_at > now() - interval '24 hours'))
      returning o.id, o.user_id as "userId", o.event_id as "eventId", e.title as "eventTitle", o.product_code as "productCode", o.plan_snapshot as "planSnapshot",
                o.amount_paise as "amountPaise", o.coupon_code as "couponCode", o.failure_reason as reason, extract(epoch from o.failed_at)::float8 as at`);
    type Row = Pick<typeof orders.$inferSelect, 'id' | 'userId' | 'eventId' | 'productCode' | 'planSnapshot' | 'amountPaise' | 'couponCode'> & { eventTitle: string; reason: string | null; at: number };
    const latest = new Map<string, Row>();
    for (const r of res.rows as unknown as Row[]) {
      const key = `${r.userId}:${r.eventId}`;
      if ((latest.get(key)?.at ?? 0) < r.at) latest.set(key, r);
    }
    for (const r of latest.values()) {
      await this.mail.toUser(
        r.userId,
        'payment.failed',
        (u) => ({
          name: u.name,
          product: soldName(r),
          productCode: r.productCode,
          eventTitle: r.eventTitle,
          eventId: r.eventId,
          amountPaise: r.amountPaise,
          couponCode: r.couponCode,
          reason: r.reason,
        }),
        { key: r.id },
      );
    }
    return latest.size;
  }
}
