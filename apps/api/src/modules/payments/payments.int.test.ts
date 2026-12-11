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
import { coupons, createDb, entitlements, eq, events, orders, runMigrations, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GatewayRefund, PaymentGateway } from './payment-gateway.js';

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
const { EntitlementsService } = await import('../entitlements/entitlements.service.js');
const { OffersService } = await import('../offers/offers.service.js');
const { CacheBus } = await import('../../infra/cache-bus.js');

/** Any method call resolves to undefined (mail, analytics, templates side effects). */
const noop = () => new Proxy({}, { get: () => () => Promise.resolve(undefined) }) as never;

function gateway(refunds: GatewayRefund[] = []): PaymentGateway {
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
      return { id: `rfnd_${++n}` };
    },
    paymentMethod: async () => 'upi',
    refundsOf: async () => refunds,
  };
}

describe.skipIf(!SAFE)('payments against Postgres', () => {
  let h: DbHandle;
  let svc: InstanceType<typeof PaymentsService>;
  let ents: InstanceType<typeof EntitlementsService>;

  beforeAll(async () => {
    h = createDb(URL_!, { max: 8 });
    await runMigrations(h.db);
    const bus = new CacheBus({ publish: async () => 0 } as never);
    ents = new EntitlementsService(h.db);
    const offers = new OffersService(h.db, {} as never, {} as never, bus);
    svc = new PaymentsService(h.db, gateway(), noop(), noop(), ents, noop(), offers, { record: () => undefined } as never, noop());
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
});
