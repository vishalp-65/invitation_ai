/**
 * Giving up on a clip, against a real Postgres. Opt-in: set TEST_DATABASE_URL to a throwaway
 * database with migrations applied. Never point it at production.
 */
import { aiGenerations, createDb, entitlements, eq, events, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { settleFailedClip } from './ai-clip.processor.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('settleFailedClip (real database)', () => {
  let handle: DbHandle;
  let userId = '';
  let eventId = '';
  const stamp = Date.now().toString(36);
  const credits = async () => (await handle.db.select().from(entitlements).where(eq(entitlements.eventId, eventId)))[0]!.credits;
  const clip = async (status: 'processing' | 'completed') => (await handle.db.insert(aiGenerations).values({ kind: 'video_clip', userId, eventId, status }).returning())[0]!;
  const job = (generationId: string, state = 'failed') => ({ data: { generationId }, getState: async () => state }) as never;

  beforeAll(async () => {
    handle = createDb(url!, { max: 2 });
    userId = (await handle.db.insert(users).values({ email: `int-clip-${stamp}@test.invalid`, name: 'T' }).returning())[0]!.id;
    eventId = (
      await handle.db
        .insert(events)
        .values({ userId, slug: `int-clip-${stamp}`, type: 'wedding', language: 'en', templateId: 'test', title: 'T', content: {} as never, settings: { timezone: 'Asia/Kolkata' } as never })
        .returning()
    )[0]!.id;
    await handle.db.insert(entitlements).values({ eventId, feature: 'ai_clip', credits: 0 });
  });
  afterAll(async () => {
    if (!handle) return;
    if (eventId) await handle.db.delete(events).where(eq(events.id, eventId));
    if (userId) await handle.db.delete(users).where(eq(users.id, userId));
    await handle.close();
  });

  it('fails the clip and returns the credit exactly once', async () => {
    const gen = await clip('processing');
    await settleFailedClip(handle, job(gen.id));
    await settleFailedClip(handle, job(gen.id));
    const [row] = await handle.db.select().from(aiGenerations).where(eq(aiGenerations.id, gen.id));
    expect(row!.status).toBe('failed');
    expect(await credits()).toBe(1);
  });

  it('leaves a finished clip, and one that will be retried, alone', async () => {
    const before = await credits();
    const done = await clip('completed');
    const retrying = await clip('processing');
    await settleFailedClip(handle, job(done.id));
    await settleFailedClip(handle, job(retrying.id, 'waiting'));
    expect(await credits()).toBe(before);
  });
});
