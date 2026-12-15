/**
 * Builder autosave against a real Postgres: two people editing one website. Opt-in: set
 * TEST_DATABASE_URL to a throwaway database with migrations applied. Never point it at production.
 */
import { createDb, eq, events, users, type DbHandle } from '@cardai/db';
import { defaultSiteDoc, siteDocSchema, type SiteDoc } from '@cardai/shared';
import { ConflictException } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { SiteAdminService } = await import('./site-admin.service.js');

const url = process.env.TEST_DATABASE_URL;
const page = (label: string): SiteDoc => {
  const doc = defaultSiteDoc({ eventType: 'wedding', community: null, primaryNames: ['A', 'B'] });
  return siteDocSchema.parse({ ...doc, opening: { ...doc.opening, label } });
};

describe.skipIf(!url)('website autosave (real database)', () => {
  let handle: DbHandle;
  let admin: InstanceType<typeof SiteAdminService>;
  let userId = '';
  let eventId = '';
  const slug = `int-ss-${Date.now().toString(36)}`;
  const none = null as never;
  const me = () => ({ id: userId, role: 'user' }) as never;

  beforeAll(async () => {
    handle = createDb(url!, { max: 4 });
    const { db } = handle;
    userId = (await db.insert(users).values({ email: `${slug}@test.invalid`, name: 'T' }).returning())[0]!.id;
    eventId = (
      await db
        .insert(events)
        .values({ userId, slug, type: 'wedding', language: 'en', templateId: 'test', title: 'T', content: { primaryNames: ['A', 'B'] } as never, settings: { timezone: 'Asia/Kolkata' } as never })
        .returning()
    )[0]!.id;
    const getOwned = async () => (await db.select().from(events).where(eq(events.id, eventId)))[0]!;
    const sites = { docOf: (e: { site: SiteDoc | null }) => e.site ?? page('default'), planOf: async () => ({ tier: 'free', features: new Set(), extraYears: 0 }), expiry: () => null } as never;
    const links = { aliasOf: async () => null, eventCode: async () => 'abc', url: (c: string) => c } as never;
    admin = new SiteAdminService(db, { getOwned, functionsOf: async () => [] } as never, sites, none, links, none, none, { forget: async () => undefined } as never);
  });
  afterAll(async () => {
    if (!handle) return;
    await handle.db.delete(events).where(eq(events.id, eventId));
    await handle.db.delete(users).where(eq(users.id, userId));
    await handle.close();
  });
  beforeEach(() => handle.db.update(events).set({ site: null }).where(eq(events.id, eventId)));

  const stored = async () => (await admin.settings(me(), eventId)).site.opening.label;

  it('saves one after the other on the copy each save returned', async () => {
    const { rev } = await admin.settings(me(), eventId);
    expect(rev).toBe('');
    const first = await admin.save(me(), eventId, { site: page('one'), base: rev });
    expect((await admin.settings(me(), eventId)).rev).toBe(first.rev);
    await admin.save(me(), eventId, { site: page('two'), base: first.rev });
    expect(await stored()).toBe('two');
  });

  it("refuses to overwrite a co-host's newer page, and hands it over", async () => {
    const { rev } = await admin.settings(me(), eventId);
    const theirs = await admin.save(me(), eventId, { site: page('theirs'), base: rev });
    const err = await admin.save(me(), eventId, { site: page('mine'), base: rev }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    const { details } = (err as ConflictException).getResponse() as { details: { rev: string; site: SiteDoc } };
    expect(details.rev).toBe(theirs.rev);
    expect(details.site.opening.label).toBe('theirs');
    expect(await stored()).toBe('theirs');
    // "Keep this copy" saves on top of what was handed over.
    await admin.save(me(), eventId, { site: page('mine'), base: details.rev });
    expect(await stored()).toBe('mine');
  });

  it('accepts the same page again when the first answer got lost', async () => {
    const { rev } = await admin.settings(me(), eventId);
    const first = await admin.save(me(), eventId, { site: page('one'), base: rev });
    expect((await admin.save(me(), eventId, { site: page('one'), base: rev })).rev).toBe(first.rev);
  });

  it('still saves for a browser tab from before the check (no base)', async () => {
    await admin.save(me(), eventId, { site: page('one') });
    await admin.save(me(), eventId, { site: page('two') });
    expect(await stored()).toBe('two');
  });
});
