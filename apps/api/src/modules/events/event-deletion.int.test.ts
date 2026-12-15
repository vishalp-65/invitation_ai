/**
 * Host deletion against a real Postgres. Opt-in: set TEST_DATABASE_URL to a throwaway database
 * with migrations applied. Never point it at production.
 */
import { createDb, eq, eventFunctions, events, guests, mediaAssets, renders, rsvps, shortAliases, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { ShortLinksService } = await import('../short-links/short-links.service.js');
const { EventsService } = await import('./events.service.js');
const { EventDeletionService } = await import('./event-deletion.service.js');
const { PublicSiteCache } = await import('./public-site-cache.js');

const url = process.env.TEST_DATABASE_URL;
const memRedis = () => {
  const m = new Map<string, string>();
  return { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v), del: async (...k: string[]) => k.forEach((x) => m.delete(x)) };
};

describe.skipIf(!url)('deleting an invitation (real database)', () => {
  let handle: DbHandle;
  let links: InstanceType<typeof ShortLinksService>;
  let eventsService: InstanceType<typeof EventsService>;
  let deletion: InstanceType<typeof EventDeletionService>;
  const removed: string[] = [];
  let userId = '';
  const stamp = Date.now().toString(36);

  async function newEvent(n: number, content: Record<string, unknown> = {}) {
    const [e] = await handle.db
      .insert(events)
      .values({
        userId,
        slug: `int-del-${stamp}-${n}`,
        type: 'wedding',
        language: 'en',
        templateId: 'test',
        title: 'Integration',
        content: content as never,
        settings: { timezone: 'Asia/Kolkata' } as never,
      })
      .returning();
    return e!;
  }

  beforeAll(async () => {
    handle = createDb(url!, { max: 4 });
    const redis = memRedis() as never;
    links = new ShortLinksService({ APP_URL: 'https://noyta.test' } as never, handle.db, redis);
    const siteCache = new PublicSiteCache(redis);
    eventsService = new EventsService(handle.db, null as never, null as never, links, siteCache);
    const storage = { delete: async (key: string) => void removed.push(key) } as never;
    deletion = new EventDeletionService(handle.db, storage, eventsService, links, siteCache);
    const [u] = await handle.db.insert(users).values({ email: `int-del-${stamp}@test.invalid`, name: 'Integration' }).returning();
    userId = u!.id;
  });
  afterAll(async () => {
    if (userId) await handle.db.delete(users).where(eq(users.id, userId));
    await handle?.close();
  });

  it('erases the invitation, frees its link, keeps shared photos and the free-plan usage', async () => {
    const me = { id: userId, role: 'user' } as never;
    const doomed = await newEvent(1);
    const photo = (name: string) => ({ userId, eventId: doomed.id, kind: 'photo' as const, storageKey: `u/${userId}/${name}-${stamp}.jpg`, contentType: 'image/jpeg', ready: true });
    const [own, shared] = await handle.db.insert(mediaAssets).values([photo('own'), photo('shared')]).returning();
    const other = await newEvent(2, { photo: shared!.id });
    await handle.db.insert(guests).values({ eventId: doomed.id, name: 'G', token: `del${stamp}` });
    await handle.db.insert(renders).values({ eventId: doomed.id, userId, format: 'image', watermark: true, inputHash: 'h' });
    const name = `del-${stamp}`;
    await links.setAlias(doomed.id, name);

    await expect(deletion.remove(me, doomed.id)).resolves.toEqual({ ok: true });

    await expect(eventsService.getOwned(me, doomed.id, 'view')).rejects.toThrow('Event not found');
    await expect(links.resolve(name)).rejects.toThrow();
    await expect(links.setAlias(other.id, name)).resolves.toBe(name);
    expect(await handle.db.select().from(guests).where(eq(guests.eventId, doomed.id))).toHaveLength(0);
    expect(await handle.db.select().from(shortAliases).where(eq(shortAliases.eventId, doomed.id))).toHaveLength(0);
    const [render] = await handle.db.select().from(renders).where(eq(renders.eventId, doomed.id));
    expect(render).toMatchObject({ status: 'completed', freeCounted: true, outputs: [] });
    const left = await handle.db.select().from(mediaAssets).where(eq(mediaAssets.userId, userId));
    expect(left.map((a) => [a.id, a.eventId])).toEqual([[shared!.id, null]]);
    expect(removed).toContain(own!.storageKey);
    expect(removed).not.toContain(shared!.storageKey);
    await expect(deletion.remove(me, doomed.id)).rejects.toThrow('Event not found');
  });

  it('counts each family once in the dashboard summary, however many functions they answer', async () => {
    const e = await newEvent(3);
    const startsAt = new Date(Date.now() + 86_400_000);
    const fns = await handle.db
      .insert(eventFunctions)
      .values(['Haldi', 'Wedding'].map((name, sortOrder) => ({ eventId: e.id, name, startsAt, venueName: 'Hall', sortOrder })))
      .returning();
    const [family, decliner] = await handle.db
      .insert(guests)
      .values(['a', 'b', 'c'].map((n, i) => ({ eventId: e.id, name: n, token: `sum${n}${stamp}`, viewCount: i })))
      .returning();
    const answer = (functionId: string, status: 'yes' | 'no' | 'maybe', headcount: number, who: object) => ({ eventId: e.id, functionId, name: 'x', status, headcount, ...who });
    await handle.db.insert(rsvps).values([
      answer(fns[0]!.id, 'yes', 2, { guestId: family!.id }),
      answer(fns[1]!.id, 'yes', 4, { guestId: family!.id }),
      answer(fns[0]!.id, 'no', 0, { guestId: decliner!.id }),
      answer(fns[0]!.id, 'maybe', 1, { phone: '+910000000001' }),
    ]);

    const { items } = await eventsService.list({ id: userId, role: 'user', email: null } as never);

    expect(items.find((i) => i.id === e.id)).toMatchObject({ guestCount: 3, openedCount: 2, comingCount: 4, replies: { yes: 1, maybe: 1, no: 1, waiting: 1 } });
  });
});
