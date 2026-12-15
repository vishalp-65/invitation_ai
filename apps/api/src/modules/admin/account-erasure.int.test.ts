/**
 * Account erasure against a real Postgres. Opt-in: set TEST_DATABASE_URL to a throwaway database
 * with migrations applied. Never point it at production.
 */
import { createDb, eq, events, guests, mediaAssets, orders, renders, siteGifts, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { ShortLinksService } = await import('../short-links/short-links.service.js');
const { EventsService } = await import('../events/events.service.js');
const { EventDeletionService } = await import('../events/event-deletion.service.js');
const { PublicSiteCache } = await import('../events/public-site-cache.js');
const { AccountErasureService } = await import('./account-erasure.service.js');

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('erasing an account (real database)', () => {
  let handle: DbHandle;
  let erasure: InstanceType<typeof AccountErasureService>;
  let deletion: InstanceType<typeof EventDeletionService>;
  const removed: string[] = [];
  const stamp = Date.now().toString(36);
  let userId = '';

  const newEvent = async (n: number) =>
    (
      await handle.db
        .insert(events)
        .values({ userId, slug: `int-era-${stamp}-${n}`, type: 'wedding', language: 'en', templateId: 'test', title: `Private ${n}`, content: { note: 'secret' } as never, settings: { timezone: 'Asia/Kolkata' } as never })
        .returning()
    )[0]!;

  beforeAll(async () => {
    handle = createDb(url!, { max: 4 });
    const redis = { get: async () => null, set: async () => 'OK', del: async () => 0 } as never;
    const siteCache = new PublicSiteCache(redis);
    const links = new ShortLinksService({ APP_URL: 'https://noyta.test' } as never, handle.db, redis);
    const eventsService = new EventsService(handle.db, null as never, null as never, links, siteCache);
    deletion = new EventDeletionService(handle.db, { delete: async (key: string) => void removed.push(key) } as never, eventsService, links, siteCache);
    erasure = new AccountErasureService(handle.db, redis, { revokeAll: async () => undefined } as never, deletion, links, { log: () => undefined } as never);
    const [u] = await handle.db.insert(users).values({ email: `int-era-${stamp}@test.invalid`, name: 'Private Person' }).returning();
    userId = u!.id;
  });
  afterAll(async () => {
    if (userId) {
      await handle.db.delete(orders).where(eq(orders.userId, userId));
      await handle.db.delete(users).where(eq(users.id, userId));
    }
    await handle?.close();
  });

  // Two kept invitations on purpose: one id and several ids used to fail in different ways.
  it('works for someone who paid: order rows stay, everything personal goes', async () => {
    const paid = [await newEvent(1), await newEvent(2)];
    const free = await newEvent(3);
    for (const e of paid) {
      await handle.db.insert(orders).values({ userId, eventId: e.id, productCode: 'website_royale', amountPaise: 99900, provider: 'mock', providerOrderId: `era-${e.id}`, status: 'paid' } as never);
      await handle.db.insert(guests).values({ eventId: e.id, name: 'Guest', phone: '+919800000000', token: `era${e.id.slice(0, 8)}` });
      await handle.db.insert(siteGifts).values({ eventId: e.id, name: 'Giver', method: 'upi', source: 'guest' });
    }
    await handle.db.insert(mediaAssets).values({ userId, eventId: free.id, kind: 'photo', storageKey: `u/${userId}/${stamp}.jpg`, contentType: 'image/jpeg', ready: true });
    await handle.db.insert(renders).values({ eventId: free.id, userId, format: 'image', watermark: true, inputHash: 'h', status: 'completed', outputs: [{ key: `r/${stamp}.png` }] as never });

    const result = await erasure.eraseUser({ id: 'another-admin', role: 'admin' } as never, userId);

    expect(result).toMatchObject({ ok: true, invitationsDeleted: 1, invitationsBlanked: 2 });
    expect(await handle.db.$count(orders, eq(orders.userId, userId))).toBe(2);
    const left = await handle.db.select().from(events).where(eq(events.userId, userId));
    expect(left.map((e) => e.id).sort()).toEqual(paid.map((e) => e.id).sort());
    for (const e of left) {
      expect(e).toMatchObject({ title: 'Erased invitation', content: {}, status: 'archived', slug: `erased-${e.id.replaceAll('-', '')}` });
      expect(await handle.db.$count(guests, eq(guests.eventId, e.id))).toBe(0);
      expect(await handle.db.$count(siteGifts, eq(siteGifts.eventId, e.id))).toBe(0);
    }
    const [u] = await handle.db.select().from(users).where(eq(users.id, userId));
    expect(u).toMatchObject({ name: null, phone: null, email: `erased-${userId}@erased.invalid` });
    await vi.waitFor(() => expect(removed).toEqual(expect.arrayContaining([`u/${userId}/${stamp}.jpg`, `r/${stamp}.png`])));
    // The gallery thumbnail goes with the photo.
    expect(removed.length).toBe(3);
  });

  it('purges an invitation without orders, row included', async () => {
    const e = await newEvent(4);
    await handle.db.insert(guests).values({ eventId: e.id, name: 'Guest', token: `pur${stamp}` });
    await deletion.purge(e);
    expect(await handle.db.$count(events, eq(events.id, e.id))).toBe(0);
    expect(await handle.db.$count(guests, eq(guests.eventId, e.id))).toBe(0);
  });
});
