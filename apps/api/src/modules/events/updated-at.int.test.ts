/**
 * `events.updated_at` decides whether saved files are out of date and how the dashboard is sorted,
 * so only edits may move it. Opt-in: TEST_DATABASE_URL = a throwaway, migrated database.
 */
import { createDb, entitlements, eq, events, guests, renders, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { ShortLinksService } = await import('../short-links/short-links.service.js');
const { EntitlementsService } = await import('../entitlements/entitlements.service.js');
const { GuestsService } = await import('../guests/guests.service.js');
const { SiteVisitorsService } = await import('../sites/site-visitors.service.js');
const { EventsService } = await import('./events.service.js');
const { PublicSiteCache } = await import('./public-site-cache.js');

const url = process.env.TEST_DATABASE_URL;
const PAST = new Date('2026-01-01T00:00:00Z');

describe.skipIf(!url)('what counts as an edit (real database)', () => {
  let handle: DbHandle;
  let links: InstanceType<typeof ShortLinksService>;
  let eventsService: InstanceType<typeof EventsService>;
  let eventId = '';
  let userId = '';
  const stamp = Date.now().toString(36);
  const none = {} as never;
  const redis = { get: async () => null, set: async () => 'OK', del: async () => 0 } as never;
  const load = async () => (await handle.db.select().from(events).where(eq(events.id, eventId)))[0]!;

  beforeAll(async () => {
    handle = createDb(url!, { max: 4 });
    links = new ShortLinksService({ APP_URL: 'https://noyta.test' } as never, handle.db, redis);
    eventsService = new EventsService(handle.db, none, none, links, new PublicSiteCache(redis));
    const [u] = await handle.db.insert(users).values({ email: `int-upd-${stamp}@test.invalid` }).returning();
    userId = u!.id;
    const [e] = await handle.db
      .insert(events)
      .values({ userId, slug: `int-upd-${stamp}`, type: 'wedding', language: 'en', templateId: 'test', title: 'T', content: {} as never, settings: { timezone: 'Asia/Kolkata' } as never })
      .returning();
    eventId = e!.id;
  });
  beforeEach(async () => void (await handle.db.update(events).set({ updatedAt: PAST }).where(eq(events.id, eventId))));
  afterAll(async () => {
    if (userId) await handle.db.delete(users).where(eq(users.id, userId));
    await handle?.close();
  });

  it('a website view and a short code are not edits', async () => {
    const visitors = new SiteVisitorsService(handle.db, redis, new EntitlementsService(handle.db), none);
    await visitors.recordView(await load(), { ip: '1.2.3.4', visitor: 'browser-1' });
    await links.eventCode(eventId);
    const after = await load();
    expect(after).toMatchObject({ viewCount: 1, visitorCount: 1 });
    expect(after.shortCode).toBeTruthy();
    expect(after.updatedAt).toEqual(PAST);
  });

  it('marking a whole send list sent is one write per kind, kept per guest', async () => {
    const rows = await handle.db.insert(guests).values([1, 2].map((n) => ({ eventId, name: `G${n}`, token: `upd${stamp}${n}` }))).returning();
    const svc = new GuestsService(none, handle.db, none, none, none, links);
    await svc.markSent(rows.map((g) => g.id), 'invite');
    await svc.markSent(rows.map((g) => g.id), 'unopened');
    for (const g of await handle.db.select().from(guests).where(eq(guests.eventId, eventId))) {
      expect(g.invitedAt).not.toBeNull();
      expect(g.nudges).toHaveLength(1);
    }
  });

  it('a plan adds its credits in one statement and stacks on a repeat purchase', async () => {
    const svc = new EntitlementsService(handle.db);
    const plan = { code: 'x', name: 'X', features: ['rsvp', 'ai_text', 'rsvp'], credits: { ai_text: 5 } } as never;
    await svc.grantProduct(handle.db, eventId, plan, null);
    await svc.grantProduct(handle.db, eventId, plan, null);
    const rows = await handle.db.select().from(entitlements).where(eq(entitlements.eventId, eventId));
    expect(Object.fromEntries(rows.map((r) => [r.feature, r.credits]))).toEqual({ rsvp: 0, ai_text: 10 });
  });

  it('suggests only names no code reads the same as', async () => {
    await handle.db.update(events).set({ shortCode: 'PrIya' }).where(eq(events.id, eventId));
    const clashes = (links as unknown as { clashesWithCode: (n: string[]) => Promise<Set<string>> }).clashesWithCode.bind(links);
    expect(await clashes(['priya', 'rahul', 'longer-name'])).toEqual(new Set(['priya']));
  });

  it('keeps the newest render of each format', async () => {
    const { RendersService } = await import('../renders/renders.service.js');
    const at = (s: number) => new Date(PAST.getTime() + s * 1000);
    await handle.db.insert(renders).values([
      { eventId, userId, format: 'image', watermark: true, inputHash: 'a', createdAt: at(1) },
      { eventId, userId, format: 'image', watermark: true, inputHash: 'b', createdAt: at(3) },
      { eventId, userId, format: 'pdf', watermark: true, inputHash: 'c', createdAt: at(2) },
    ]);
    const svc = Object.create(RendersService.prototype) as InstanceType<typeof RendersService>;
    // Only the query and its order are under test: file links and staleness have their own unit tests.
    Object.assign(svc, {
      db: handle.db,
      events: eventsService,
      entitlements: new EntitlementsService(handle.db),
      typicalSeconds: { get: async () => new Map() },
      toDto: (r: object) => r,
      inputFor: () => ({ inputHash: 'now' }),
    });
    const { items } = await svc.latestForEvent({ id: userId, role: 'user' } as never, eventId);
    expect((items as unknown as Array<{ inputHash: string }>).map((r) => r.inputHash)).toEqual(['b', 'c']);
  });
});
