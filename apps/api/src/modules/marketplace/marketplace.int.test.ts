/**
 * Template review and unpaid-order reminders against a real Postgres. Opt-in: set
 * TEST_DATABASE_URL to a throwaway database with migrations applied. Never point it at production.
 */
import { createDb, eq, events, marketplaceTemplates, orders, sql, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Constructor tokens only; the real module reads the environment.
vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { LifecycleService } = await import('../mail/lifecycle.service.js');
const { MarketplaceService } = await import('./marketplace.service.js');

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('marketplace and reminders (real database)', () => {
  let handle: DbHandle;
  let userId = '';
  beforeAll(async () => {
    handle = createDb(url!, { max: 2 });
    userId = (await handle.db.insert(users).values({ email: `int-market-${Date.now().toString(36)}@test.invalid`, name: 'T' }).returning())[0]!.id;
  });
  afterAll(async () => {
    if (!handle) return;
    if (userId) {
      await handle.db.delete(orders).where(eq(orders.userId, userId));
      await handle.db.delete(events).where(eq(events.userId, userId));
      await handle.db.delete(marketplaceTemplates).where(eq(marketplaceTemplates.designerId, userId));
      await handle.db.delete(users).where(eq(users.id, userId));
    }
    await handle.close();
  });

  it('sends a draft to review once, and never an approved design', async () => {
    const market = new MarketplaceService(handle.db, {} as never, {} as never);
    const me = { id: userId, role: 'user' } as never;
    const [t] = await handle.db
      .insert(marketplaceTemplates)
      .values({ designerId: userId, templateKey: `t-${Date.now()}`, name: 'T', layout: 'classic', theme: {}, eventTypes: [], communities: [], tags: [] } as never)
      .returning();
    expect((await market.submit(me, t!.id)).status).toBe('submitted');
    await handle.db.update(marketplaceTemplates).set({ status: 'approved' }).where(eq(marketplaceTemplates.id, t!.id));
    await expect(market.submit(me, t!.id)).rejects.toThrow(/approved/);
    const [after] = await handle.db.select().from(marketplaceTemplates).where(eq(marketplaceTemplates.id, t!.id));
    expect(after!.status).toBe('approved');
  });

  it('does not remind anyone about an invitation they deleted', async () => {
    const send = vi.fn(async () => undefined);
    const life = new LifecycleService({} as never, handle.db, { send } as never, { eligibleWhere: () => eq(users.id, userId) } as never, {} as never);
    const [ev] = await handle.db
      .insert(events)
      .values({ userId, slug: `int-life-${Date.now().toString(36)}`, type: 'wedding', language: 'en', templateId: 't', title: 'T', content: {}, settings: {} } as never)
      .returning();
    const order = () => handle.db.insert(orders).values({ userId, eventId: ev!.id, productCode: 'image_hd', amountPaise: 100, provider: 'razorpay', status: 'created', createdAt: sql`now() - interval '30 hours'` } as never);
    await order();
    await handle.db.update(events).set({ deletedAt: new Date() }).where(eq(events.id, ev!.id));
    expect(await life.abandonedCheckouts()).toBe(0);
    await handle.db.update(events).set({ deletedAt: null }).where(eq(events.id, ev!.id));
    expect(await life.abandonedCheckouts()).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
