import {
  and,
  desc,
  designerEarnings,
  designerProfiles,
  entitlements,
  eq,
  events,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  marketplaceTemplates,
  ne,
  or,
  orders,
  sql,
  users,
  type Database,
} from '@cardai/db';
import {
  DEFAULT_DESIGNER_REVENUE_SHARE_PCT,
  planOwned,
  type CheckoutConflict,
  type CheckoutDto,
  type CreateOrderInput,
  type PaymentDto,
  type PricedProduct,
  type VerifyPaymentInput,
} from '@cardai/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import { bumpCounter } from '../../common/redis.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { WEBHOOK_FAIL_KEY } from '../ops/ops.keys.js';
import { AnalyticsService } from '../analytics/analytics.service.js';
import { MailService } from '../mail/mail.service.js';
import { OffersService } from '../offers/offers.service.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { EventsService } from '../events/events.service.js';
import { paymentDto, soldName } from './payment-dto.js';
import { GatewayRefusedError, PAYMENT_GATEWAY, type GatewayDispute, type PaymentGateway } from './payment-gateway.js';
import { revocationPlan, soldPlan, type SoldOrder } from './plans.js';

type OrderRow = typeof orders.$inferSelect;

/** An unpaid order this young is continued instead of replaced. Well under the 30-minute coupon hold. */
const REUSE_ORDER_MS = 15 * 60_000;
/** `refund_reason` of refunds we learned about from the gateway; the health check looks for it. */
export const REFUND_FOUND_REASON = 'Recorded from Razorpay';
/** `orders.refund_id` while a refund call is in flight: `pending:<epoch ms>` (legacy: bare `pending`). */
export const REFUND_CLAIM = 'pending';

const conflict = (message: string, details: CheckoutConflict) => new ConflictException({ message, details });

/** Retries a DB write a few times with a short backoff (for writes that must land after money moved). */
export async function withRetry<T>(fn: () => PromiseLike<T>, attempts = 3, baseMs = 250): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** (i - 1)));
    }
  }
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly events: EventsService,
    private readonly entitlements: EntitlementsService,
    private readonly offers: OffersService,
    private readonly analytics: AnalyticsService,
    private readonly mail: MailService,
  ) {}

  async products() {
    const { products } = await this.offers.active();
    return { items: Object.values(products).filter((p) => !p.disabled), gateway: this.gateway.name };
  }

  async createOrder(user: AuthUser, input: CreateOrderInput): Promise<CheckoutDto> {
    // Production without Razorpay keys: refuse before any order row is written
    if (this.gateway.name === 'disabled') throw new ServiceUnavailableException('Payments are not available yet. Please try again later.');
    const event = await this.events.getOwned(user, input.eventId);
    const product = await this.offers.product(input.productCode);
    if (product.disabled) throw new BadRequestException(`${product.name} is not available right now.`);

    // Money may already be in from an earlier try whose result never reached us: never charge twice.
    const paidId = await this.settleEarlierTries(user.id, event.id, product.code);
    if (paidId) throw conflict('Your earlier payment for this went through. There is nothing more to pay.', { reason: 'already_paid', orderId: paidId });

    const { features } = await this.entitlements.forEvent(event.id);
    if (product.code === 'royale_upgrade' && !features.has('website_premium')) {
      throw new BadRequestException('The Royale upgrade is for invitations that already have Site Premium. Choose Site Royale instead.');
    }
    if (planOwned(product, [...features])) throw new BadRequestException(`This invitation already has everything in ${product.name}.`);

    const [me] = await this.db.select({ phone: users.phone, name: users.name, email: users.email }).from(users).where(eq(users.id, user.id));
    const order = await this.openOrder(user.id, event, product, input);
    return {
      orderId: order.id,
      provider: 'razorpay',
      providerOrderId: order.providerOrderId ?? (await this.openAtGateway(order)),
      keyId: this.gateway.publicKey,
      amountPaise: order.amountPaise,
      currency: 'INR',
      productName: product.name,
      discountPaise: order.discountPaise,
      prefill: { contact: me?.phone ?? '', name: me?.name ?? undefined, email: me?.email ?? undefined },
    };
  }

  /**
   * The order row to pay: the same unpaid one when nothing changed since the last try, else a new
   * one. Continuing an order matters for money: the gateway accepts one payment per order, so a
   * second tab or a second click can't charge twice.
   *
   * The price is always computed here (admin override -> running sale -> coupon), never trusted from
   * the browser.
   */
  private async openOrder(userId: string, event: { id: string; templateId: string }, product: PricedProduct, input: CreateOrderInput): Promise<OrderRow> {
    const plan = await this.offers.planDef(product.code);
    return this.db.transaction(async (tx) => {
      if (input.couponCode) await this.offers.lockCoupon(input.couponCode, tx);
      const coupon = input.couponCode ? await this.offers.quote(userId, input.couponCode, product.code, tx) : null;
      const amountPaise = coupon ? coupon.totalPaise : product.pricePaise;
      if (input.expectedPaise != null && amountPaise > input.expectedPaise) {
        throw conflict('The price changed while this page was open. Please check the new total.', { reason: 'price_changed' });
      }

      const [open] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.userId, userId),
            eq(orders.eventId, event.id),
            eq(orders.productCode, product.code),
            eq(orders.status, 'created'),
            eq(orders.provider, this.gateway.name),
            eq(orders.amountPaise, amountPaise),
            sql`${orders.couponCode} is not distinct from ${coupon?.code ?? null}::text`,
            sql`${orders.planSnapshot} = ${JSON.stringify(plan)}::jsonb`,
            isNotNull(orders.providerOrderId),
            gte(orders.createdAt, new Date(Date.now() - REUSE_ORDER_MS)),
          ),
        )
        .orderBy(desc(orders.createdAt))
        .limit(1);
      if (open) return open;

      if (coupon) await this.offers.releaseOwnHolds(userId, coupon.code, tx);
      const [order] = await tx
        .insert(orders)
        .values({
          userId,
          eventId: event.id,
          productCode: product.code,
          amountPaise,
          listPricePaise: product.basePricePaise,
          discountPaise: product.basePricePaise - amountPaise,
          couponCode: coupon?.code ?? null,
          saleId: product.sale?.id ?? null,
          provider: this.gateway.name,
          templateId: event.templateId,
          planSnapshot: plan,
        })
        .returning();
      return order!;
    });
  }

  /** Makes the gateway's order for ours and returns its id. */
  private async openAtGateway(order: OrderRow): Promise<string> {
    try {
      const gw = await this.gateway.createOrder(order.amountPaise, order.id, { orderId: order.id, eventId: order.eventId, product: order.productCode });
      // Without the gateway id a payment could never be matched back to this order: retry, then give up cleanly.
      await withRetry(() => this.db.update(orders).set({ providerOrderId: gw.id }).where(eq(orders.id, order.id)));
      return gw.id;
    } catch (err) {
      this.logger.error({ err, orderId: order.id }, 'Could not start checkout');
      await this.db.update(orders).set({ status: 'failed' }).where(eq(orders.id, order.id)).catch(() => undefined);
      throw new ServiceUnavailableException('We could not start the payment right now. Please try again in a minute.');
    }
  }

  /** Asks the gateway about this person's latest unpaid tries at the same plan; returns one that was paid. */
  private async settleEarlierTries(userId: string, eventId: string, productCode: string): Promise<string | null> {
    const tries = await this.db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.userId, userId),
          eq(orders.eventId, eventId),
          eq(orders.productCode, productCode),
          inArray(orders.status, ['created', 'failed']),
          eq(orders.provider, this.gateway.name),
          isNotNull(orders.providerOrderId),
          gte(orders.createdAt, new Date(Date.now() - 86_400_000)),
        ),
      )
      .orderBy(desc(orders.createdAt))
      .limit(3);
    const paid = await Promise.all(
      tries.map((o) =>
        this.syncOrder(o).catch((err: Error) => {
          // The gateway is slow or down: opening checkout is still the best we can do.
          this.logger.warn({ err, orderId: o.id }, 'Could not check an earlier payment');
          return false;
        }),
      ),
    );
    return tries[paid.indexOf(true)]?.id ?? null;
  }

  /**
   * Asks the gateway what became of an unpaid order and records it: unlocks the plan when money
   * came in (the browser was closed, the webhook was lost), or notes why the last try failed.
   * Returns true when the order is paid now.
   */
  async syncOrder(order: Pick<OrderRow, 'id' | 'providerOrderId' | 'amountPaise'>): Promise<boolean> {
    if (!order.providerOrderId) return false;
    const payments = await this.gateway.paymentsOf(order.providerOrderId);
    let good = payments.find((p) => p.status === 'captured');
    if (!good) {
      good = payments.find((p) => p.status === 'authorized');
      if (good) await this.gateway.capture(good.id, order.amountPaise);
    }
    if (good) {
      await this.fulfil(order.providerOrderId, good.id, good.method);
      return true;
    }
    const last = payments.at(-1);
    if (last?.status === 'failed') await this.recordFailure(order.providerOrderId, last.error, new Date(last.createdAt * 1000));
    await this.db.update(orders).set({ gatewayCheckedAt: new Date() }).where(eq(orders.id, order.id));
    return false;
  }

  /** Notes a declined try. The order stays payable, and one that is already paid is left alone. */
  private async recordFailure(providerOrderId: string, reason: string | null | undefined, at: Date) {
    await this.db
      .update(orders)
      .set({ failedAt: at, failureReason: reason?.slice(0, 300) ?? null })
      .where(and(eq(orders.providerOrderId, providerOrderId), eq(orders.status, 'created'), or(isNull(orders.failedAt), lt(orders.failedAt, at))));
  }

  /** Called by the browser right after Checkout succeeds. The webhook and `syncOrder` are the backup paths. */
  async verify(user: AuthUser, input: VerifyPaymentInput) {
    const order = await this.ownOrder(user, input.orderId);
    if (!order.providerOrderId || order.providerOrderId !== input.razorpayOrderId) throw new BadRequestException('Order mismatch');
    if (!this.gateway.verifyCheckoutSignature(input.razorpayOrderId, input.razorpayPaymentId, input.razorpaySignature)) {
      throw new BadRequestException('Payment verification failed');
    }
    await this.fulfil(order.providerOrderId, input.razorpayPaymentId);
    return { ok: true, orderId: order.id, eventId: order.eventId };
  }

  // ---------------- The customer's own payments ----------------

  private async ownOrder(user: AuthUser, id: string): Promise<OrderRow> {
    const [order] = await this.db.select().from(orders).where(and(eq(orders.id, id), eq(orders.userId, user.id)));
    if (!order) throw new NotFoundException('Payment not found');
    return order;
  }

  /** Payments made, plus declined tries from the last 30 days. Checkouts merely opened are left out. */
  async listOwn(user: AuthUser): Promise<{ items: PaymentDto[] }> {
    const rows = await this.db
      .select({ order: orders, title: events.title, deletedAt: events.deletedAt })
      .from(orders)
      .innerJoin(events, eq(events.id, orders.eventId))
      .where(
        and(
          eq(orders.userId, user.id),
          or(inArray(orders.status, ['paid', 'refunded']), and(eq(orders.status, 'created'), gte(orders.failedAt, new Date(Date.now() - 30 * 86_400_000)))),
        ),
      )
      .orderBy(desc(orders.createdAt))
      .limit(100);
    return { items: rows.map((r) => paymentDto(r.order, r)) };
  }

  async getOwn(user: AuthUser, id: string): Promise<PaymentDto> {
    const order = await this.ownOrder(user, id);
    const [event] = await this.db.select({ title: events.title, deletedAt: events.deletedAt }).from(events).where(eq(events.id, order.eventId));
    return paymentDto(order, event);
  }

  /** "Did my payment go through?": asks the gateway when we don't know yet, then answers. */
  async checkOwn(user: AuthUser, id: string): Promise<PaymentDto> {
    const order = await this.ownOrder(user, id);
    if (order.status === 'created' || order.status === 'failed') {
      await this.syncOrder(order).catch((err: Error) => this.logger.warn({ err, orderId: id }, 'Could not check a payment'));
    }
    return this.getOwn(user, id);
  }

  async emailOwnReceipt(user: AuthUser, id: string) {
    const order = await this.ownOrder(user, id);
    if (!order.paidAt) throw new BadRequestException('Only paid orders have a receipt');
    const to = await this.mail.recipient(user.id);
    if (!to) throw new BadRequestException('Add an email address in Settings to get receipts by email.');
    // Once a minute at most: a double tap sends one.
    await this.queueReceipt(order, `${order.id}-asked-${Math.floor(Date.now() / 60_000)}`);
    return { to: to.email };
  }

  /** Admin: check one unpaid order with the gateway now. */
  async adminCheck(orderId: string) {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'created' && order.status !== 'failed') throw new BadRequestException('This order is already settled.');
    if (!order.providerOrderId) throw new BadRequestException('This checkout never reached Razorpay, so nothing was paid.');
    try {
      return { paid: await this.syncOrder(order) };
    } catch (err) {
      throw new ServiceUnavailableException(`Razorpay could not be checked: ${(err as Error).message}`);
    }
  }

  // ---------------- Webhook ----------------

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!signature || !this.gateway.verifyWebhookSignature(rawBody, signature)) {
      await this.countWebhookFailure();
      throw new BadRequestException('Invalid signature');
    }
    const { event, payload } = JSON.parse(rawBody.toString('utf8')) as {
      event: string;
      payload?: {
        payment?: { entity?: { id: string; order_id?: string | null; method?: string; error_description?: string | null; created_at?: number } };
        refund?: { entity?: { id: string; payment_id: string } };
        dispute?: { entity?: GatewayDispute };
      };
    };
    const payment = payload?.payment?.entity;
    const refund = payload?.refund?.entity;
    const dispute = payload?.dispute?.entity;
    try {
      if ((event === 'payment.captured' || event === 'order.paid') && payment?.order_id) {
        await this.fulfil(payment.order_id, payment.id, payment.method);
      } else if (event === 'payment.failed' && payment?.order_id) {
        await this.recordFailure(payment.order_id, payment.error_description, payment.created_at ? new Date(payment.created_at * 1000) : new Date());
      } else if (event.startsWith('refund.') && refund) {
        const [order] = await this.db.select().from(orders).where(eq(orders.providerPaymentId, refund.payment_id));
        // A refund being made from here right now records itself (or `reconcileRefunds` settles it).
        if (order && !order.refundId?.startsWith(REFUND_CLAIM)) await this.settleRefunds(order);
      } else if (event.startsWith('payment.dispute.') && dispute) {
        await this.recordDispute(dispute);
      }
    } catch (err) {
      await this.countWebhookFailure();
      throw err;
    }
    return { ok: true };
  }

  /**
   * Notes a chargeback on its order; the 10-minute check tells the admins. Webhooks can arrive late
   * or twice, so one that is decided never goes back to open. Money and access are not touched.
   */
  private async recordDispute(d: GatewayDispute) {
    const decided = ['won', 'lost', 'closed'].includes(d.status);
    await this.db
      .update(orders)
      .set({ disputeId: d.id, disputeStatus: d.status, disputeReason: d.reason_code ?? null, disputeDueAt: d.respond_by ? new Date(d.respond_by * 1000) : null })
      .where(
        and(
          eq(orders.providerPaymentId, d.payment_id),
          decided ? undefined : sql`not (${orders.disputeId} is not distinct from ${d.id}::text and ${orders.disputeStatus} in ('won', 'lost', 'closed'))`,
        ),
      );
  }

  /** Read by the 10-minute health check: several failures in an hour raise an alert. */
  private async countWebhookFailure() {
    await bumpCounter(this.redis, WEBHOOK_FAIL_KEY, 3600).catch(() => undefined);
  }

  /**
   * Admin refund through the gateway. A conditional update claims the order first (`pending:<ms>`),
   * so two clicks (or two admins) can never refund twice. Once the gateway accepts the refund, the
   * money has moved: it is recorded with one atomic increment (retried), and only then is access
   * revoked. If recording still fails, the claim stays and `reconcileRefunds` settles it from the
   * gateway's own refund list, so the order is never stuck and never refunded twice.
   */
  async refund(adminId: string, orderId: string, input: { amountPaise?: number; reason: string; revokeAccess: boolean }) {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'paid' || !order.providerPaymentId) throw new BadRequestException('Only paid orders can be refunded.');
    const left = order.amountPaise - order.refundedPaise;
    const amount = input.amountPaise ?? left;
    if (amount <= 0 || amount > left) throw new BadRequestException(`You can refund up to ${(left / 100).toFixed(0)} rupees on this order.`);
    // Also pinned to the refunded amount we validated against, so a concurrent refund can't slip in between.
    const [claimed] = await this.db
      .update(orders)
      .set({ refundId: `${REFUND_CLAIM}:${Date.now()}` })
      .where(
        sql`${orders.id} = ${orderId} and ${orders.refundedPaise} = ${order.refundedPaise} and (${orders.refundId} is null or ${orders.refundId} not like ${`${REFUND_CLAIM}%`})`,
      )
      .returning({ id: orders.id });
    if (!claimed) throw new ConflictException('A refund for this order is already in progress.');
    let refundId: string;
    let refundStatus: OrderRow['refundStatus'];
    try {
      const made = await this.gateway.refund(order.providerPaymentId, amount, { orderId, reason: input.reason.slice(0, 200), by: adminId });
      refundId = made.id;
      refundStatus = made.status ?? 'pending';
    } catch (err) {
      if (!(err instanceof GatewayRefusedError)) {
        // No answer: the refund may have gone through. Releasing the claim now could pay it twice.
        this.logger.error({ err, orderId, amount }, 'Refund sent but not confirmed; left for reconciliation');
        throw new ServiceUnavailableException(
          'Razorpay did not answer, so this refund may or may not have gone through. It is checked automatically within 30 minutes. Do not refund again before then.',
        );
      }
      await this.db.update(orders).set({ refundId: order.refundId }).where(eq(orders.id, orderId));
      throw new BadRequestException(`Refund failed: ${err.message}`);
    }

    const full = amount === left;
    try {
      await withRetry(() =>
        this.db
          .update(orders)
          .set({
            refundId,
            refundStatus,
            refundedPaise: sql`${orders.refundedPaise} + ${amount}`,
            refundedAt: new Date(),
            refundReason: input.reason,
            status: sql`case when ${orders.refundedPaise} + ${amount} >= ${orders.amountPaise} then 'refunded'::order_status else ${orders.status} end`,
          })
          .where(eq(orders.id, orderId)),
      );
    } catch (err) {
      this.logger.error({ err, orderId, refundId, amount }, 'Refund issued at the gateway but not recorded; left for reconciliation');
      throw new InternalServerErrorException(
        `Razorpay accepted refund ${refundId}, but saving it failed. It will be reconciled automatically within 30 minutes. Do not refund again.`,
      );
    }

    if (full) await this.undoSale(order);

    let revoked = false;
    if (full && input.revokeAccess) {
      try {
        await this.revokeOrderAccess(order);
        revoked = true;
      } catch (err) {
        this.logger.error({ err, orderId }, 'Refund recorded but revoking access failed');
      }
    }
    await this.sendRefundMail(order, amount, full, refundId);
    this.logger.log(`Order ${orderId} refunded ${amount} paise (${full ? 'full' : 'partial'})`);
    return { ok: true, refundId, amountPaise: amount, full, revoked };
  }

  /**
   * A full refund, however it was made: the coupon wasn't really used, and the designer's unpaid share
   * goes. Best effort: the money is already back.
   */
  private async undoSale(order: Pick<OrderRow, 'id' | 'couponCode'>) {
    const warn = (what: string) => (err: Error) => this.logger.warn({ err, orderId: order.id }, what);
    if (order.couponCode) await this.offers.releaseUse(order.couponCode).catch(warn('Could not give the coupon use back'));
    await this.db
      .delete(designerEarnings)
      .where(and(eq(designerEarnings.orderId, order.id), eq(designerEarnings.status, 'pending')))
      .catch(warn('Could not cancel the designer share'));
  }

  /**
   * Takes back what a fully refunded order unlocked.
   * Entitlement rows are one per (event, feature) and repeat purchases only add credits, so the
   * row's `order_id` is not this order's grant: see `revocationPlan`.
   */
  private async revokeOrderAccess(order: SoldOrder & { eventId: string }) {
    await this.db.transaction(async (tx) => {
      // One after the other: a transaction is a single connection, which runs one query at a time.
      const rows = await tx
        .select({ feature: entitlements.feature, credits: entitlements.credits, orderId: entitlements.orderId })
        .from(entitlements)
        .where(eq(entitlements.eventId, order.eventId));
      const others = await tx
        .select({ id: orders.id, productCode: orders.productCode, planSnapshot: orders.planSnapshot })
        .from(orders)
        .where(and(eq(orders.eventId, order.eventId), eq(orders.status, 'paid'), ne(orders.id, order.id)));
      for (const step of revocationPlan(order, others, rows)) {
        const where = and(eq(entitlements.eventId, order.eventId), eq(entitlements.feature, step.feature));
        if (step.action === 'delete') await tx.delete(entitlements).where(where);
        else await tx.update(entitlements).set({ credits: step.credits, orderId: step.orderId }).where(where);
      }
    });
  }

  /**
   * Makes an order match the refunds the gateway holds for it: one made in the Razorpay dashboard,
   * one whose answer we never got, or one the bank sent back (which makes the order paid again).
   * Access is never touched here; that stays an admin decision. Returns nothing when the order
   * changed meanwhile.
   */
  async settleRefunds(order: OrderRow): Promise<{ orderId: string; refundedPaise: number; recovered: boolean } | undefined> {
    const all = await this.gateway.refundsOf(order.providerPaymentId!);
    const live = all.filter((r) => r.status !== 'failed');
    const total = Math.min(order.amountPaise, live.reduce((sum, r) => sum + r.amountPaise, 0));
    const refundId = live.at(-1)?.id ?? null;
    const recovered = total > order.refundedPaise;
    const full = total >= order.amountPaise;
    const [row] = await this.db
      .update(orders)
      .set({
        refundId,
        refundStatus: all.at(-1)?.status ?? null,
        gatewayCheckedAt: new Date(),
        ...(total !== order.refundedPaise ? { refundedPaise: total, status: full ? ('refunded' as const) : ('paid' as const) } : {}),
        ...(recovered ? { refundedAt: new Date(), refundReason: REFUND_FOUND_REASON } : {}),
      })
      // Only if nobody else recorded a refund meanwhile.
      .where(and(eq(orders.id, order.id), eq(orders.refundedPaise, order.refundedPaise), sql`${orders.refundId} is not distinct from ${order.refundId}::text`))
      .returning({ id: orders.id });
    if (!row) return undefined;
    // The bank sent a full refund back: the order is paid again, so its coupon is used again.
    if (!full && order.status === 'refunded' && order.couponCode) await this.offers.markUsed(order.couponCode);
    if (recovered) {
      if (full) await this.undoSale(order);
      await this.sendRefundMail(order, total - order.refundedPaise, full, refundId!);
      this.logger.log(`Order ${order.id}: ${total} paise refunded, recorded from the gateway`);
    }
    return { orderId: order.id, refundedPaise: total, recovered };
  }

  private async sendRefundMail(order: OrderRow, amountPaise: number, full: boolean, refundId: string) {
    const eventTitle = await this.eventTitle(order.eventId);
    await this.mail.toUser(
      order.userId,
      'payment.refund',
      (u) => ({ name: u.name, orderId: order.id, product: soldName(order), eventTitle, amountPaise, full, refundId }),
      { key: `refund-${refundId}` },
    );
  }

  /**
   * Idempotent: the conditional UPDATE ensures entitlements are granted exactly once even if the
   * browser callback and the webhook race each other.
   */
  private async fulfil(providerOrderId: string, providerPaymentId: string, method?: string | null) {
    type Paid = { order: typeof orders.$inferSelect; earning?: { designerId: string; templateName: string; amountPaise: number } };
    const paid = await this.db.transaction(async (tx): Promise<Paid | undefined> => {
      const [order] = await tx
        .update(orders)
        .set({ status: 'paid', providerPaymentId, paidAt: new Date(), failureReason: null, ...(method ? { paymentMethod: method } : {}) })
        // Only unpaid orders. A refunded order must never flip back to paid: the browser can resend its
        // still-valid Checkout signature and Razorpay retries webhooks, both long after a refund.
        // 'failed' stays allowed: an admin may cancel a checkout the customer then still paid.
        .where(sql`${orders.providerOrderId} = ${providerOrderId} AND ${orders.status} in ('created', 'failed')`)
        .returning();
      if (!order) return undefined; // already fulfilled, or refunded
      let earning: Paid['earning'];

      // The plan as sold (snapshot); orders made before snapshots fall back to the plan's definition now.
      const plan = soldPlan(order) ?? (await this.offers.planDef(order.productCode, tx));
      await this.entitlements.grantProduct(tx, order.eventId, plan, order.id);

      // Marketplace revenue share for the template used at purchase time.
      if (order.templateId?.startsWith('mkt-')) {
        const [tpl] = await tx.select().from(marketplaceTemplates).where(eq(marketplaceTemplates.templateKey, order.templateId));
        if (tpl) {
          const [profile] = await tx.select().from(designerProfiles).where(eq(designerProfiles.userId, tpl.designerId));
          const pct = profile?.revenueSharePct ?? DEFAULT_DESIGNER_REVENUE_SHARE_PCT;
          const amountPaise = Math.floor((order.amountPaise * pct) / 100);
          const [inserted] = await tx
            .insert(designerEarnings)
            .values({ designerId: tpl.designerId, orderId: order.id, templateKey: tpl.templateKey, amountPaise })
            .onConflictDoNothing()
            .returning({ id: designerEarnings.id });
          if (inserted && amountPaise > 0) earning = { designerId: tpl.designerId, templateName: tpl.name, amountPaise };
          await tx
            .update(marketplaceTemplates)
            .set({ salesCount: sql`${marketplaceTemplates.salesCount} + 1` })
            .where(eq(marketplaceTemplates.id, tpl.id));
        }
      }
      if (order.couponCode) await this.offers.markUsed(order.couponCode, tx);
      return { order, earning };
    });
    if (paid) {
      // Side effects run only after the commit, so a rolled-back payment leaves no trace.
      const { order } = paid;
      this.logger.log(`Order ${order.id} paid (${order.productCode})`);
      this.analytics.record('purchase', { userId: order.userId }, { templateId: order.templateId, props: { product: order.productCode, amountPaise: order.amountPaise, coupon: order.couponCode } });
      void this.sendPaymentMails(paid.order, paid.earning);
      // UPI vs card vs net banking, for the revenue report (best effort).
      if (!paid.order.paymentMethod) {
        void this.gateway
          .paymentMethod(providerPaymentId)
          .then((m) => (m ? this.db.update(orders).set({ paymentMethod: m }).where(eq(orders.id, paid.order.id)) : undefined))
          .catch(() => undefined);
      }
    }
  }

  /** After commit: receipt to the buyer and, for marketplace templates, an earning note to the designer. */
  private async sendPaymentMails(order: typeof orders.$inferSelect, earning?: { designerId: string; templateName: string; amountPaise: number }) {
    await this.sendReceipt(order);
    if (earning) {
      await this.mail.toUser(earning.designerId, 'marketplace.sale_earned', (u) => ({ name: u.name, templateName: earning.templateName, amountPaise: earning.amountPaise }), { key: order.id });
    }
  }

  /** Admin: email the receipt for a paid order again (a fresh dedupe key so it really goes out). */
  async resendReceipt(orderId: string) {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'paid') throw new BadRequestException('Only paid orders have a receipt');
    const to = await this.mail.recipient(order.userId);
    if (!to) throw new BadRequestException('This customer has no verified email address');
    await this.queueReceipt(order, `${order.id}-resend-${Date.now()}`);
    return { to: to.email };
  }

  /** For emails. Never throws: the money has moved by then, so a mail problem must not read as a failed payment or refund. */
  private async eventTitle(eventId: string): Promise<string> {
    const [event] = await this.db
      .select({ title: events.title })
      .from(events)
      .where(eq(events.id, eventId))
      .catch(() => []);
    return event?.title || 'Your invitation';
  }

  /** The receipt sent on payment. Its key makes a second call for the same order do nothing. */
  sendReceipt(order: OrderRow) {
    return this.queueReceipt(order, order.id);
  }

  private async queueReceipt(order: typeof orders.$inferSelect, key: string) {
    const [eventTitle, product] = [await this.eventTitle(order.eventId), soldName(order)];
    await this.mail.toUser(
      order.userId,
      'payment.receipt',
      (u) => ({
        name: u.name,
        orderId: order.id,
        product,
        eventTitle,
        listPricePaise: order.listPricePaise ?? order.amountPaise + order.discountPaise,
        discountPaise: order.discountPaise,
        couponCode: order.couponCode,
        amountPaise: order.amountPaise,
        paymentId: order.providerPaymentId,
        paidAt: (order.paidAt ?? new Date()).toISOString(),
        eventId: order.eventId,
      }),
      { key },
    );
  }
}
