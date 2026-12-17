/**
 * What guests and hosts write on the day, against a real Postgres: RSVPs, the guest list import and
 * the photo album. Opt-in: set TEST_DATABASE_URL to a throwaway database with migrations applied.
 * Never point it at production.
 */
import { and, createDb, eq, eventFunctions, events, guests, mediaAssets, rsvps, users, type DbHandle } from '@cardai/db';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { SitesService } = await import('./sites.service.js');
const { MediaService } = await import('../media/media.service.js');
const { GuestsService } = await import('../guests/guests.service.js');

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('guest writes (real database)', () => {
  let handle: DbHandle;
  let sites: InstanceType<typeof SitesService>;
  let guestList: InstanceType<typeof GuestsService>;
  let userId = '';
  let eventId = '';
  let fnId = '';
  const slug = `int-gw-${Date.now().toString(36)}`;
  const files = new Map<string, Buffer>();
  const none = null as never;

  beforeAll(async () => {
    handle = createDb(url!, { max: 6 });
    const { db } = handle;
    userId = (await db.insert(users).values({ email: `${slug}@test.invalid`, name: 'T' }).returning())[0]!.id;
    eventId = (
      await db
        .insert(events)
        .values({ userId, slug, type: 'wedding', language: 'en', templateId: 'test', title: 'T', status: 'published', content: { primaryNames: ['A', 'B'] } as never, settings: { timezone: 'Asia/Kolkata', rsvpEnabled: true } as never })
        .returning()
    )[0]!.id;
    fnId = (await db.insert(eventFunctions).values({ eventId, key: 'wedding', name: 'Wedding', venueName: 'Hall', startsAt: new Date(Date.now() + 30 * 86_400_000), sortOrder: 0 } as never).returning())[0]!.id;

    const storage = {
      head: async (k: string) => (files.has(k) ? { bytes: files.get(k)!.length } : null),
      get: async (k: string) => files.get(k)!,
      put: async (k: string, b: Buffer) => void files.set(k, b),
      delete: async (k: string) => void files.delete(k),
      publicUrl: (k: string) => `https://cdn.test/${k}`,
    } as never;
    const eventsService = { functionsOf: () => db.select().from(eventFunctions).where(eq(eventFunctions.eventId, eventId)), getOwned: async () => ({ id: eventId, slug }), assertAccess: async () => undefined } as never;
    const media = new MediaService(db, storage, none, eventsService, { on: () => undefined } as never);
    const entitlements = { forEvent: async () => ({ features: new Set(['rsvp']), credits: {}, since: {} }), has: async () => false } as never;
    sites = new SitesService({ JWT_ACCESS_SECRET: 'x'.repeat(32) } as never, db, none, storage, eventsService, none, media, none, entitlements, none, none, none);
    let code = 0;
    guestList = new GuestsService(none, db, eventsService, entitlements, none, { newGuestCode: () => `${slug.slice(-6)}${code++}` } as never);
  });
  afterAll(async () => {
    if (!handle) return;
    await handle.db.delete(mediaAssets).where(eq(mediaAssets.userId, userId));
    await handle.db.delete(events).where(eq(events.id, eventId));
    await handle.db.delete(users).where(eq(users.id, userId));
    await handle.close();
  });

  describe('RSVP', () => {
    beforeEach(() => handle.db.delete(rsvps).where(eq(rsvps.eventId, eventId)));
    const answer = (headcounts: number[], phone = '+919800000001') =>
      sites.submitRsvp(slug, { name: 'Ravi', phone, responses: headcounts.map((headcount) => ({ functionId: fnId, status: 'yes' as const, headcount })) });
    const saved = () => handle.db.select({ headcount: rsvps.headcount }).from(rsvps).where(eq(rsvps.eventId, eventId));

    it('counts a function once when an answer repeats it (the last one wins)', async () => {
      await answer([4, 2]);
      expect(await saved()).toEqual([{ headcount: 2 }]);
    });

    it('keeps one answer when the same person sends it many times at once', async () => {
      // Several rounds: once the pool's connections are open, the requests truly overlap.
      for (let round = 0; round < 10; round++) {
        await Promise.all(Array.from({ length: 5 }, () => answer([3], `+91980000010${round}`)));
      }
      expect(await saved()).toHaveLength(10);
    });
  });

  it('gives a personal link its last answers back, so a "no" stays a "no"', async () => {
    const { db } = handle;
    const [second] = await db.insert(eventFunctions).values({ eventId, key: 'haldi', name: 'Haldi', venueName: 'Home', startsAt: new Date(Date.now() + 29 * 86_400_000), sortOrder: 1 } as never).returning();
    const [guest] = await db.insert(guests).values({ eventId, name: 'Asha', maxPax: 4, token: `${slug}-tok` } as never).returning();
    const replyOf = () => (sites as unknown as { replyOf: (id: string) => Promise<unknown> }).replyOf(guest!.id);
    try {
      expect(await replyOf()).toBeNull();
      await sites.submitRsvp(slug, {
        guestToken: guest!.token,
        name: 'Asha',
        responses: [
          { functionId: fnId, status: 'yes', headcount: 3 },
          { functionId: second!.id, status: 'no', headcount: 2 },
        ],
        mealPreference: 'jain',
        needsAccommodation: true,
        note: 'Arriving late',
      });
      const reply = (await replyOf()) as { responses: unknown[] };
      expect(reply).toMatchObject({ mealPreference: 'jain', needsAccommodation: true, note: 'Arriving late' });
      expect(reply.responses).toHaveLength(2);
      expect(reply.responses).toEqual(expect.arrayContaining([{ functionId: fnId, status: 'yes', headcount: 3 }, { functionId: second!.id, status: 'no', headcount: 0 }]));
    } finally {
      await db.delete(guests).where(eq(guests.id, guest!.id));
      await db.delete(eventFunctions).where(eq(eventFunctions.id, second!.id));
    }
  });

  describe('guest list import', () => {
    const contacts = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => ({ name: `G${from + i}`, phone: `+9198${String(10_000_000 + from + i)}`, maxPax: 2 }));
    const run = (list: ReturnType<typeof contacts>) => guestList.import({ id: userId } as never, eventId, list);

    it('lets a free host import the same contacts again with a few new ones', async () => {
      expect(await run(contacts(0, 20))).toEqual({ created: 20, skipped: 0 });
      expect(await run(contacts(0, 22))).toEqual({ created: 2, skipped: 20 });
    });

    it('still refuses more than the free limit, and adds nobody', async () => {
      await expect(run(contacts(0, 30))).rejects.toThrow('Free plan supports');
      expect(await handle.db.$count(guests, eq(guests.eventId, eventId))).toBe(22);
    });
  });

  describe('guest album photo', () => {
    const upload = async (body: Buffer) => {
      const id = randomUUID();
      const storageKey = `u/${userId}/album/${eventId}/${id}.jpg`;
      files.set(storageKey, body);
      await handle.db.insert(mediaAssets).values({ id, userId, eventId, kind: 'photo', storageKey, contentType: 'image/jpeg', bytes: body.length, meta: { source: 'guest_album', uploader: 'Ravi', approved: false } });
      return { id, storageKey };
    };

    it('loses its hidden data, gets a small copy, and still waits for approval', async () => {
      const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#a33' } }).withExif({ IFD3: { GPSLatitude: '28/1 36/1 0/1', GPSLatitudeRef: 'N' } }).jpeg().toBuffer();
      expect((await sharp(photo).metadata()).exif).toBeDefined();
      const { id, storageKey } = await upload(photo);
      expect(await sites.albumComplete(slug, id)).toMatchObject({ pending: true });
      expect((await sharp(files.get(storageKey)!).metadata()).exif).toBeUndefined();
      const [row] = await handle.db.select().from(mediaAssets).where(eq(mediaAssets.id, id));
      expect(row!.ready).toBe(true);
      expect(row!.meta).toMatchObject({ source: 'guest_album', approved: false, thumb: true });

      const album = () => (sites as unknown as { approvedAlbum: (id: string) => Promise<{ urls: string[]; thumbs: Record<string, string> }> }).approvedAlbum(eventId);
      expect((await album()).urls).toEqual([]);
      await handle.db.update(mediaAssets).set({ meta: { ...row!.meta, approved: true } }).where(eq(mediaAssets.id, id));
      const full = `https://cdn.test/${storageKey}`;
      expect(await album()).toEqual({ urls: [full], thumbs: { [full]: full.replace('.jpg', '.thumb.webp') } });
    });

    it('is refused and removed when it is not a photo', async () => {
      const { id, storageKey } = await upload(Buffer.from('<script>not a photo</script>'));
      await expect(sites.albumComplete(slug, id)).rejects.toThrow('not a valid photo');
      expect(files.has(storageKey)).toBe(false);
      expect(await handle.db.$count(mediaAssets, and(eq(mediaAssets.id, id)))).toBe(0);
    });
  });
});
