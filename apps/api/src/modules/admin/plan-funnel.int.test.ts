/**
 * The admin's "how plans sell" numbers against a real Postgres. Opt-in: set TEST_DATABASE_URL to a
 * throwaway database with migrations applied. Never point it at production.
 */
import { analyticsEvents, createDb, type DbHandle } from '@cardai/db';
import type { SQL } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { AdminAnalyticsService } = await import('./admin-analytics.service.js');

const url = process.env.TEST_DATABASE_URL;
let handle: DbHandle;
beforeAll(() => {
  if (url) handle = createDb(url, { max: 2 });
});
afterAll(() => handle?.close());

it.skipIf(!url)('counts people who opened checkout, and how many of those pressed Pay', async () => {
  const store = { cached: (_key: string, make: () => unknown) => make(), rows: async (q: SQL) => (await handle.db.execute(q)).rows };
  const service = new AdminAnalyticsService(store as never, {} as never);
  const read = async () => {
    const r = await service.plans('7d');
    const plan = (code: string) => r.items.find((i) => i.code === code)?.opened ?? 0;
    return { opened: r.openedCheckout, pressed: r.pressedPay, started: r.startedCheckout, a: plan('funnel_a'), b: plan('funnel_b') };
  };
  const before = await read();
  const who = (n: number) => `funnel-${Date.now()}-${n}`;
  const [one, two, three] = [who(1), who(2), who(3)];
  const page = '/dashboard/checkout';
  await handle.db.insert(analyticsEvents).values([
    // Looked at two plans, came back, then paid: one person, counted once per plan.
    { name: 'checkout_view', visitorId: one, path: page, props: { product: 'funnel_a' } },
    { name: 'checkout_view', visitorId: one, path: page, props: { product: 'funnel_a' } },
    { name: 'checkout_view', visitorId: one, path: page, props: { product: 'funnel_b' } },
    { name: 'checkout_start', visitorId: one, path: page, props: { product: 'funnel_b' } },
    // Looked and left.
    { name: 'checkout_view', visitorId: two, path: page, props: { product: 'funnel_a' } },
    // A quick buy in the editor never opens checkout.
    { name: 'checkout_start', visitorId: three, path: '/editor/x', props: { product: 'funnel_a' } },
  ]);
  const after = await read();
  expect(after).toEqual({ opened: before.opened + 2, pressed: before.pressed + 1, started: before.started + 2, a: before.a + 2, b: before.b + 1 });
});
