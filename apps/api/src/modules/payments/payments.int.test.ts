/**
 * Money paths against a real Postgres: concurrent fulfilment, coupon use inside the transaction,
 * refund claims and late webhooks after a refund. Fakes can't show these (they are about row locks,
 * conditional updates and rollbacks).
 *
 * Runs only when TEST_DATABASE_URL points at a throwaway database (CI starts postgres:17 for it):
 *   docker run --rm -d -p 5433:5432 -e POSTGRES_PASSWORD=test postgres:17
 *   TEST_DATABASE_URL=postgres://postgres:test@localhost:5433/postgres npx vitest run payments.int
 * Migrations are applied first; every test makes its own user, event and orders.
 */
import { randomUUID } from 'node:crypto';
import { adminAlerts, coupons, createDb, designerEarnings, entitlements, eq, events, orders, runMigrations, users, type DbHandle } from '@cardai/db';
import { priceProducts } from '@cardai/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GatewayRefusedError, type GatewayPayment, type GatewayRefund, type PaymentGateway } from './payment-gateway.js';

vi.mock('../../infra/infra.module.js', () => ({
  DB: Symbol('DB'),
  DB_READ: Symbol('DB_READ'),
  REDIS: Symbol('REDIS'),
  STORAGE: Symbol('STORAGE'),
  OPENROUTER: Symbol('OPENROUTER'),
}));

const URL_ = process.env.TEST_DATABASE_URL;
// Never against a hosted database: these tests write and expect a fresh schema.
const SAFE = Boolean(URL_) && !/neon\.tech|supabase|amazonaws|digitalocean/i.test(URL_ ?? '');

const { PaymentsService } = await import('./payments.service.js');
const { PaymentWatchService } = await import('./payment-watch.service.js');
const { EntitlementsService } = await import('../entitlements/entitlements.service.js');
const { OffersService } = await import('../offers/offers.service.js');
const { CacheBus } = await import('../../infra/cache-bus.js');
const { OpsService } = await import('../ops/ops.service.js');

const captured: string[] = [];
const sent: Array<{ userId: string; kind: string; props: Record<string, unknown>; key?: string }> = [];
const mail = {
  toUser: async (userId: string, kind: string, build: (u: { name: string }) => Record<string, unknown>, opts?: { key?: string }) =>
    void sent.push({ userId, kind, props: build({ name: 'T' }), key: opts?.key }),
} as never;

/** Any method call resolves to undefined (mail, analytics, templates side effects). */
const noop = () => new Proxy({}, { get: () => () => Promise.resolve(undefined) }) as never;

/** What the fake gateway holds, set by each test: tries per gateway order, refunds per payment. */
const tries = new Map<string, GatewayPayment[]>();
const refunds = new Map<string, GatewayRefund[]>();
let refundError: Error | null = null;
const attempt = (status: GatewayPayment['status'], at = Date.now() / 1000): GatewayPayment => ({ id: `pay_${randomUUID()}`, status, method: 'upi', error: status === 'failed' ? 'Declined by the bank' : null, createdAt: Math.floor(at) });

function gateway(): PaymentGateway {
  let n = 0;
  return {
    name: 'mock',
    publicKey: 'test',
    createOrder: async (amountPaise) => ({ id: `order_${randomUUID()}`, amountPaise }),
    verifyCheckoutSignature: () => true,
    verifyWebhookSignature: () => true,
    // A little delay so two refund calls really overlap.
    refund: async () => {
      await new Promise((r) => setTimeout(r, 30));
      if (refundError) throw refundError;
      return { id: `rfnd_${++n}` };
    },
    paymentMethod: async () => 'upi',
    refundsOf: async (id) => refunds.get(id) ?? [],
    paymentsOf: async (id) => tries.get(id) ?? [],
    capture: async (id) => void captured.push(id),
  };
}

describe.skipIf(!SAFE)('payments against Postgres', () => {
  let h: DbHandle;
  let svc: InstanceType<typeof PaymentsService>;
  let watch: InstanceType<typeof PaymentWatchService>;
  let ents: InstanceType<typeof EntitlementsService>;

  beforeAll(async () => {
    h = createDb(URL_!, { max: 8 });
    await runMigrations(h.db);
    const bus = new CacheBus({ publish: async () => 0 } as never);
    ents = new EntitlementsService(h.db);
    const offers = new OffersService(h.db, {} as never, {} as never, bus);
    const prices = { products: priceProducts({}, null) };
    vi.spyOn(offers, 'active').mockImplementation(async () => prices as never);
    const ev = { getOwned: async (_u: unknown, id: string) => (await h.db.select().from(events).where(eq(events.id, id)))[0] } as never;
    const gw = gateway();
    svc = new PaymentsService(h.db, gw, noop(), ev, ents, offers, { record: () => undefined } as never, mail);
    watch = new PaymentWatchService(h.db, gw, svc, mail);
  }, 60_000);

  afterAll(async () => {
    await h?.close();
  });

  /** A user, an event and one unpaid order for `productCode`. */
  async function setup(productCode = 'combo', couponCode: string | null = null) {
    const [user] = await h.db.insert(users).values({ email: `t-${randomUUID()}@example.test` }).returning();
    const [event] = await h.db
      .insert(events)
      .values({ userId: user!.id, slug: `t-${randomUUID().slice(0, 12)}`, type: 'wedding', language: 'en', templateId: 'raat-mahal-maroon', title: 'Test', content: {} as never, settings: {} as never })
      .returning();
    const providerOrderId = `order_${randomUUID()}`;
    const [order] = await h.db
      .insert(orders)
      .values({ userId: user!.id, eventId: event!.id, productCode, amountPaise: 119_900, provider: 'mock', providerOrderId, couponCode, templateId: event!.templateId })
      .returning();
    const asUser = { id: user!.id, role: 'user' } as never;
    const pay = () => svc.verify(asUser, { orderId: order!.id, razorpayOrderId: providerOrderId, razorpayPaymentId: `pay_${order!.id}`, razorpaySignature: 'sig' });
    const webhook = () =>
      svc.handleWebhook(Buffer.from(JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: `pay_${order!.id}`, order_id: providerOrderId } } } })), 'sig');
    return { user: user!, event: event!, order: order!, pay, webhook };
  }

  const grants = (eventId: string) => h.db.select().from(entitlements).where(eq(entitlements.eventId, eventId));
  const orderRow = async (id: string) => (await h.db.select().from(orders).where(eq(orders.id, id)))[0]!;

  it('grants a paid plan exactly once when the browser callback and the webhook race', async () => {
    const { event, order, pay, webhook } = await setup('combo');
    await Promise.all([pay(), webhook(), pay(), webhook()]);
    const rows = await grants(event.id);
    expect(rows.map((r) => r.feature).sort()).toEqual(['ai_clip', 'image_hd', 'personalized_links', 'print_pdf', 'rsvp', 'video_hd', 'website_premium'].sort());
    // The one AI clip credit was added once, not four times.
    expect(rows.find((r) => r.feature === 'ai_clip')!.credits).toBe(1);
    expect((await orderRow(order.id)).status).toBe('paid');
  });

  it('counts a coupon use once, and not at all when fulfilment rolls back', async () => {
    const code = `T${randomUUID().slice(0, 8).toUpperCase()}`;
    await h.db.insert(coupons).values({ code, kind: 'percent', value: 10 });
    const ok = await setup('card', code);
    await Promise.all([ok.pay(), ok.webhook()]);
    const used = async () => (await h.db.select().from(coupons).where(eq(coupons.code, code)))[0]!.usedCount;
    expect(await used()).toBe(1);

    const bad = await setup('card', code);
    const spy = vi.spyOn(ents, 'grantProduct').mockRejectedValueOnce(new Error('boom'));
    await expect(bad.pay()).rejects.toThrow('boom');
    spy.mockRestore();
    expect(await used()).toBe(1);
    expect((await orderRow(bad.order.id)).status).toBe('created');
    expect(await grants(bad.event.id)).toHaveLength(0);
  });

  it('lets only one of two simultaneous refunds through', async () => {
    const { order, pay } = await setup('card');
    await pay();
    const results = await Promise.allSettled([
      svc.refund('admin', order.id, { reason: 'test', revokeAccess: false }),
      svc.refund('admin', order.id, { reason: 'test', revokeAccess: false }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const row = await orderRow(order.id);
    expect(row.refundedPaise).toBe(row.amountPaise);
    expect(row.status).toBe('refunded');
  });

  it('never turns a refunded order back to paid on a late webhook', async () => {
    const { event, order, pay, webhook } = await setup('card');
    await pay();
    await svc.refund('admin', order.id, { reason: 'test', revokeAccess: true });
    expect(await grants(event.id)).toHaveLength(0);
    await webhook();
    await pay();
    expect((await orderRow(order.id)).status).toBe('refunded');
    expect(await grants(event.id)).toHaveLength(0);
  });

  /** A user with an invitation and nothing bought yet. */
  async function buyer() {
    const { user, event, order } = await setup('card');
    await h.db.delete(orders).where(eq(orders.id, order.id));
    const as = { id: user.id, role: 'user' } as never;
    return { user, event, as, start: (productCode: string, more: object = {}) => svc.createOrder(as, { eventId: event.id, productCode, ...more }) };
  }
  const newCoupon = async (over: object = {}) => {
    const code = `C${randomUUID().slice(0, 8).toUpperCase()}`;
    await h.db.insert(coupons).values({ code, kind: 'percent', value: 10, ...over });
    return code;
  };
  const age = (id: string, values: Partial<typeof orders.$inferInsert>) => h.db.update(orders).set(values).where(eq(orders.id, id));
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);

  it('continues the same unpaid order, and starts a new one when the price differs', async () => {
    const b = await buyer();
    const first = await b.start('card');
    expect((await b.start('card')).orderId).toBe(first.orderId);
    const code = await newCoupon();
    const cheaper = await b.start('card', { couponCode: code });
    expect(cheaper.orderId).not.toBe(first.orderId);
    expect(cheaper.amountPaise).toBe(7_100);
    // Trying again with a one-per-person code works: an open checkout is not a use.
    expect((await b.start('card', { couponCode: code })).orderId).toBe(cheaper.orderId);
  });

  it('never charges twice when an earlier payment went through unnoticed', async () => {
    const b = await buyer();
    const first = await b.start('card');
    tries.set(first.providerOrderId, [attempt('failed', 1), attempt('captured')]);
    const err = await b.start('card').catch((e: { getResponse(): unknown }) => e.getResponse());
    expect(err).toMatchObject({ details: { reason: 'already_paid', orderId: first.orderId } });
    expect((await grants(b.event.id)).map((g) => g.feature)).toEqual(['image_hd']);
    await expect(b.start('card')).rejects.toThrow('already has everything');
  });

  it('stops when the price went up since the page was opened', async () => {
    const b = await buyer();
    await expect(b.start('card', { expectedPaise: 100 })).rejects.toThrow('price changed');
    await expect(b.start('card', { expectedPaise: 7_900 })).resolves.toMatchObject({ amountPaise: 7_900 });
  });

  it('gives the last use of a coupon to one of many people checking out together', async () => {
    const code = await newCoupon({ maxUses: 1 });
    const people = await Promise.all([buyer(), buyer(), buyer(), buyer()]);
    const out = await Promise.allSettled(people.map((p) => p.start('card', { couponCode: code })));
    expect(out.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('finds money whose browser callback and webhook were both lost', async () => {
    const paid = await buyer();
    const o = await paid.start('card');
    const held = await buyer();
    const authorised = await held.start('video');
    await age(o.orderId, { createdAt: ago(20) });
    await age(authorised.orderId, { createdAt: ago(20) });
    tries.set(o.providerOrderId, [attempt('captured')]);
    const auth = attempt('authorized');
    tries.set(authorised.providerOrderId, [auth]);
    const out = await watch.reconcileOpenOrders();
    expect(out.recovered).toEqual(expect.arrayContaining([o.orderId, authorised.orderId]));
    expect(captured).toContain(auth.id);
    expect(await orderRow(o.orderId)).toMatchObject({ status: 'paid', paymentMethod: 'upi' });
    expect(sent.some((m) => m.kind === 'payment.receipt' && m.userId === paid.user.id)).toBe(true);
  });

  it('emails about a declined payment once, after a pause, and not when a later try worked', async () => {
    const b = await buyer();
    const o = await b.start('card');
    const decline = (payment: string) => svc.handleWebhook(Buffer.from(JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: payment, order_id: o.providerOrderId, error_description: 'Declined by the bank' } } } })), 'sig');
    const mails = () => sent.filter((m) => m.kind === 'payment.failed' && m.userId === b.user.id);
    await decline('pay_x');
    expect((await svc.getOwn(b.as, o.orderId)).state).toBe('failed');
    await watch.mailFailures();
    expect(mails()).toHaveLength(0);
    await age(o.orderId, { failedAt: ago(25) });
    await watch.mailFailures();
    await watch.mailFailures();
    expect(mails()).toHaveLength(1);
    expect(mails()[0]!.props).toMatchObject({ productCode: 'card', reason: 'Declined by the bank' });

    const ok = await setup('card');
    await age(ok.order.id, { failedAt: ago(25) });
    await ok.pay();
    await watch.mailFailures();
    expect(sent.some((m) => m.kind === 'payment.failed' && m.userId === ok.user.id)).toBe(false);
  });

  it('keeps the refund claim when the gateway gave no answer, and settles it later', async () => {
    const { order, pay } = await setup('card');
    await pay();
    refundError = new Error('timeout');
    await expect(svc.refund('admin', order.id, { reason: 'test', revokeAccess: false })).rejects.toThrow('may or may not');
    refundError = null;
    await expect(svc.refund('admin', order.id, { reason: 'test', revokeAccess: false })).rejects.toThrow('already in progress');
    await age(order.id, { refundId: `pending:${ago(20).getTime()}` });
    refunds.set(`pay_${order.id}`, [{ id: 'rfnd_late', amountPaise: order.amountPaise, status: 'processed', createdAt: 1 }]);
    await watch.reconcileRefunds();
    expect(await orderRow(order.id)).toMatchObject({ status: 'refunded', refundId: 'rfnd_late', refundStatus: 'processed' });
  });

  it('frees the order again when the gateway refused the refund', async () => {
    const { order, pay } = await setup('card');
    await pay();
    refundError = new GatewayRefusedError('Not enough balance');
    await expect(svc.refund('admin', order.id, { reason: 'test', revokeAccess: false })).rejects.toThrow('Not enough balance');
    refundError = null;
    await expect(svc.refund('admin', order.id, { reason: 'test', revokeAccess: false })).resolves.toMatchObject({ full: true });
  });

  it('records a refund made in the Razorpay dashboard, and undoes it when the bank returns it', async () => {
    const { user, order, pay } = await setup('card');
    await pay();
    const hook = (event: string) => svc.handleWebhook(Buffer.from(JSON.stringify({ event, payload: { refund: { entity: { id: 'rfnd_d', payment_id: `pay_${order.id}` } } } })), 'sig');
    const held = (status: GatewayRefund['status']) => refunds.set(`pay_${order.id}`, [{ id: 'rfnd_d', amountPaise: order.amountPaise, status, createdAt: 1 }]);
    held('processed');
    await hook('refund.processed');
    await hook('refund.processed');
    expect(await orderRow(order.id)).toMatchObject({ status: 'refunded', refundedPaise: order.amountPaise });
    expect(sent.filter((m) => m.kind === 'payment.refund' && m.userId === user.id)).toHaveLength(1);
    held('failed');
    await hook('refund.failed');
    expect(await orderRow(order.id)).toMatchObject({ status: 'paid', refundedPaise: 0, refundStatus: 'failed' });
  });

  it("shows people their own payments only", async () => {
    const mine = await setup('card');
    await mine.pay();
    const other = await buyer();
    expect((await svc.listOwn({ id: mine.user.id } as never)).items.map((p) => p.id)).toEqual([mine.order.id]);
    await expect(svc.getOwn(other.as, mine.order.id)).rejects.toThrow('not found');
  });

  it('alerts admins about lost webhooks, returned refunds and plans paid twice', async () => {
    const lost = await setup('card');
    tries.set((await orderRow(lost.order.id)).providerOrderId!, [attempt('captured')]);
    await age(lost.order.id, { createdAt: ago(30) });
    const returned = await setup('card');
    await returned.pay();
    await age(returned.order.id, { refundStatus: 'failed' });
    const first = await setup('card');
    await first.pay();
    await age(first.order.id, { planSnapshot: { name: 'Complete', features: ['image_hd', 'ai_clip'], credits: { ai_clip: 1 } } });
    const { id: _id, providerOrderId: _order, providerPaymentId: _payment, ...copy } = await orderRow(first.order.id);
    const [second] = await h.db.insert(orders).values({ ...copy, paidAt: new Date(copy.paidAt!.getTime() + 1000) }).returning();

    const ops = new OpsService({} as never, h.db, {} as never, {} as never, {} as never, {} as never, watch, {} as never);
    const alerts = await (ops as unknown as { checkMoney(): Promise<Array<{ kind: string; data?: { orders: string[] } }>> }).checkMoney();
    const of = (kind: string) => alerts.find((a) => a.kind === kind)?.data?.orders ?? [];
    expect(of('payments-recovered')).toContain(lost.order.id);
    expect(of('refund-failed')).toContain(returned.order.id);
    expect(of('paid-twice')).toContain(second!.id);
    expect(of('paid-twice')).not.toContain(first.order.id);
  });

  it('learns how a pending refund ended without any webhook', async () => {
    const { order, pay } = await setup('card');
    await pay();
    await svc.refund('admin', order.id, { reason: 'test', revokeAccess: false });
    const row = await orderRow(order.id);
    expect(row.refundStatus).toBe('pending');
    refunds.set(`pay_${order.id}`, [{ id: row.refundId!, amountPaise: order.amountPaise, status: 'processed', createdAt: 1 }]);
    await watch.followRefunds();
    expect((await orderRow(order.id)).refundStatus).toBe('pending'); // too fresh to ask
    await age(order.id, { refundedAt: ago(90), gatewayCheckedAt: null });
    await watch.followRefunds();
    expect(await orderRow(order.id)).toMatchObject({ status: 'refunded', refundStatus: 'processed', refundedPaise: order.amountPaise });
  });

  it('takes the designer share and the coupon use back on a full refund, even when access stays', async () => {
    const code = await newCoupon();
    const used = async () => (await h.db.select().from(coupons).where(eq(coupons.code, code)))[0]!.usedCount;
    const { user, event, order, pay } = await setup('card', code);
    await pay();
    await h.db.insert(designerEarnings).values({ designerId: user.id, orderId: order.id, templateKey: 'mkt-x', amountPaise: 1000 });
    const share = () => h.db.select().from(designerEarnings).where(eq(designerEarnings.orderId, order.id));
    await svc.refund('admin', order.id, { amountPaise: 100, reason: 'part', revokeAccess: false });
    expect(await share()).toHaveLength(1);
    await svc.refund('admin', order.id, { reason: 'rest', revokeAccess: false });
    expect(await share()).toHaveLength(0);
    expect(await used()).toBe(0);
    expect(await grants(event.id)).toHaveLength(1);

    // The bank sends it back: paid again, so the code is used again.
    refunds.set(`pay_${order.id}`, [{ id: 'rfnd_back', amountPaise: order.amountPaise, status: 'failed', createdAt: 1 }]);
    await svc.settleRefunds(await orderRow(order.id));
    expect((await orderRow(order.id)).status).toBe('paid');
    expect(await used()).toBe(1);
  });

  it('keeps a payment or refund successful when the mail lookup fails', async () => {
    const broken = { db: { select: () => ({ from: () => ({ where: () => Promise.reject(new Error('connection lost')) }) }) } };
    const title = (svc as unknown as { eventTitle(this: unknown, id: string): Promise<string> }).eventTitle;
    await expect(title.call(broken, 'x')).resolves.toBe('Your invitation');
  });

  it('sends a receipt again only under the key that stops duplicates', async () => {
    const { user, order, pay } = await setup('card');
    await pay();
    await age(order.id, { paidAt: ago(10) });
    await watch.ensureReceipts();
    const keys = sent.filter((m) => m.kind === 'payment.receipt' && m.userId === user.id).map((m) => m.key);
    expect(keys).toEqual([order.id, order.id]);
  });

  const dispute = (orderId: string, event: string, status: string) =>
    svc.handleWebhook(
      Buffer.from(JSON.stringify({ event: `payment.dispute.${event}`, payload: { dispute: { entity: { id: 'disp_1', payment_id: `pay_${orderId}`, status, reason_code: 'not_received', respond_by: 1_900_000_000 } } } })),
      'sig',
    );

  it('records a dispute, and never reopens a decided one on a late webhook', async () => {
    const { event, order, pay } = await setup('card');
    await pay();
    await dispute(order.id, 'created', 'open');
    expect(await orderRow(order.id)).toMatchObject({ status: 'paid', disputeStatus: 'open', disputeReason: 'not_received', disputeDueAt: new Date(1_900_000_000_000) });
    await dispute(order.id, 'lost', 'lost');
    await dispute(order.id, 'created', 'open');
    expect((await orderRow(order.id)).disputeStatus).toBe('lost');
    expect(await grants(event.id)).toHaveLength(1);
  });

  it('tells admins about every money problem once, even two of a kind close together', async () => {
    const store = new Map<string, string>();
    const redis = {
      mget: async (keys: string[]) => keys.map((k) => store.get(k) ?? null),
      set: async (k: string, v: string, ...rest: unknown[]) => (rest.includes('NX') && store.has(k) ? null : (store.set(k, v), 'OK')),
    };
    type Alerts = Array<{ kind: string; data?: { orders: string[] } }>;
    const ops = new OpsService({} as never, h.db, redis as never, {} as never, { send: async () => undefined } as never, {} as never, watch, {} as never);
    const run = async () => {
      const alerts = await (ops as unknown as { checkMoney(): Promise<Alerts> }).checkMoney();
      for (const a of alerts) await ops.raise(a as never);
    };
    const told = async (kind: string, id: string) =>
      (await h.db.select().from(adminAlerts).where(eq(adminAlerts.kind, kind))).filter((a) => (a.data as { orders: string[] }).orders.includes(id)).length;

    const one = await setup('card');
    await one.pay();
    await dispute(one.order.id, 'created', 'open');
    await run();
    const two = await setup('card');
    await two.pay();
    await dispute(two.order.id, 'created', 'open');
    const gone = await setup('card');
    await h.db.update(events).set({ deletedAt: ago(5) }).where(eq(events.id, gone.event.id));
    await gone.pay();
    await run();
    await run();
    expect(await told('payment-disputed', one.order.id)).toBe(1);
    expect(await told('payment-disputed', two.order.id)).toBe(1);
    expect(await told('paid-for-deleted', gone.order.id)).toBe(1);
  });
});
