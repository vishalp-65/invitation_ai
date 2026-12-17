/**
 * Who may touch an invitation, against a real Postgres. `access` (loads the event) and
 * `assertAccess` (only checks) must always agree. Opt-in: TEST_DATABASE_URL = a throwaway, migrated database.
 */
import { createDb, eq, eventMembers, events, inArray, users, type DbHandle } from '@cardai/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../common/auth.decorators.js';
import type { Need } from './events.service.js';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { EventsService } = await import('./events.service.js');

const url = process.env.TEST_DATABASE_URL;
const NEEDS: Need[] = ['view', 'guests', 'edit', 'owner'];
const PEOPLE = ['owner', 'editor', 'guests', 'viewer', 'pending', 'stranger', 'admin'] as const;
/** What each person may do; everything else must fail. */
const ALLOWED: Record<(typeof PEOPLE)[number], Need[]> = {
  owner: ['view', 'guests', 'edit', 'owner'],
  editor: ['view', 'guests', 'edit'],
  guests: ['view', 'guests'],
  viewer: ['view'],
  pending: [],
  stranger: [],
  admin: ['view'],
};

describe.skipIf(!url)('invitation access (real database)', () => {
  let handle: DbHandle;
  let svc: InstanceType<typeof EventsService>;
  let eventId = '';
  const ids = {} as Record<(typeof PEOPLE)[number], string>;
  const stamp = Date.now().toString(36);
  const none = {} as never;
  const user = (who: (typeof PEOPLE)[number]) => ({ id: ids[who], role: who === 'admin' ? 'admin' : 'user' }) as AuthUser;
  const outcome = (run: Promise<unknown>) => run.then(() => 'ok', (err: Error) => err.message);

  beforeAll(async () => {
    handle = createDb(url!, { max: 4 });
    svc = new EventsService(handle.db, none, none, none, none);
    const rows = await handle.db.insert(users).values(PEOPLE.map((p) => ({ email: `int-acc-${p}-${stamp}@test.invalid` }))).returning();
    PEOPLE.forEach((p, i) => (ids[p] = rows[i]!.id));
    const [e] = await handle.db
      .insert(events)
      .values({ userId: ids.owner, slug: `int-acc-${stamp}`, type: 'wedding', language: 'en', templateId: 'test', title: 'T', content: {} as never, settings: {} as never })
      .returning();
    eventId = e!.id;
    await handle.db.insert(eventMembers).values(
      (['editor', 'guests', 'viewer', 'pending'] as const).map((p) => ({
        eventId,
        email: `int-acc-${p}-${stamp}@test.invalid`,
        userId: ids[p],
        role: p === 'pending' ? ('editor' as const) : p,
        acceptedAt: p === 'pending' ? null : new Date(),
      })),
    );
  });
  afterAll(async () => {
    if (!handle) return;
    await handle.db.delete(users).where(inArray(users.id, Object.values(ids)));
    await handle.close();
  });

  it.each(PEOPLE)('%s', async (who) => {
    for (const need of NEEDS) {
      const checked = await outcome(svc.assertAccess(user(who), eventId, need));
      expect(checked === 'ok', `${who} / ${need}`).toBe(ALLOWED[who].includes(need));
      expect(checked).toBe(await outcome(svc.access(user(who), eventId, need)));
    }
  });

  it('is gone for everyone once deleted', async () => {
    await handle.db.update(events).set({ deletedAt: new Date() }).where(eq(events.id, eventId));
    for (const who of PEOPLE) {
      expect(await outcome(svc.assertAccess(user(who), eventId, 'view'))).toBe('Event not found');
      expect(await outcome(svc.getOwned(user(who), eventId, 'view'))).toBe('Event not found');
    }
  });
});
