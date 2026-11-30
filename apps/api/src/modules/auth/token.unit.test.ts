import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));

/** Drizzle helpers as plain predicates over in-memory rows, so the fake DB below can run real WHERE clauses. */
vi.mock('@cardai/db', () => {
  type Row = Record<string, unknown>;
  const col = (k: string) => ({ k });
  return {
    sessions: { id: col('id'), userId: col('userId'), refreshTokenHash: col('refreshTokenHash'), userAgent: col('userAgent'), expiresAt: col('expiresAt'), revokedAt: col('revokedAt'), createdAt: col('createdAt') },
    eq: (c: { k: string }, v: unknown) => (r: Row) => r[c.k] === v,
    and: (...ps: ((r: Row) => boolean)[]) => (r: Row) => ps.every((p) => p(r)),
    isNull: (c: { k: string }) => (r: Row) => r[c.k] == null,
    gt: (c: { k: string }, v: Date) => (r: Row) => (r[c.k] as Date) > v,
  };
});

const { TokenService, ROTATE_AFTER_SEC, REFRESH_GRACE_SEC } = await import('./token.service.js');
const { sha256 } = await import('../../common/crypto.js');

type Row = { id: string; userId: string; refreshTokenHash: string; expiresAt: Date; revokedAt: Date | null; createdAt: Date };
type Pred = (r: Row) => boolean;

function setup() {
  const rows: Row[] = [];
  const pick = (r: Row, shape: Record<string, { k: string }>) => Object.fromEntries(Object.entries(shape).map(([key, c]) => [key, r[c.k as keyof Row]]));
  const db = {
    insert: () => ({
      values: (v: Omit<Row, 'id' | 'revokedAt' | 'createdAt'>) => {
        const row: Row = { id: `s${rows.length + 1}`, revokedAt: null, createdAt: new Date(), ...v };
        rows.push(row);
        return { returning: async () => [{ id: row.id }] };
      },
    }),
    select: (shape: Record<string, { k: string }>) => ({ from: () => ({ where: async (p: Pred) => rows.filter(p).map((r) => pick(r, shape)) }) }),
    update: () => ({
      set: (patch: Partial<Row>) => ({
        where: (p: Pred) => {
          const hit = rows.filter(p);
          for (const r of hit) Object.assign(r, patch);
          return Object.assign(Promise.resolve(), { returning: async () => hit.map((r) => ({ id: r.id, userId: r.userId })) });
        },
      }),
    }),
  };
  const store = new Map<string, string>();
  const redis = {
    get: async (k: string) => store.get(k) ?? null,
    mget: async (...ks: string[]) => ks.map((k) => store.get(k) ?? null),
    set: async (k: string, v: string, ...opts: unknown[]) => {
      if (opts.includes('NX') && store.has(k)) return null;
      store.set(k, v);
      return 'OK';
    },
    del: async (k: string) => Number(store.delete(k)),
  };
  const svc = new TokenService({ JWT_ACCESS_SECRET: 'x'.repeat(32) } as never, db as never, redis as never);
  const load = async (id: string) => ({ id, role: 'user' as const });
  const refresh = (rt: string) => svc.refresh(rt, 'ua', load);
  const byToken = (rt: string) => rows.find((r) => r.refreshTokenHash === sha256(rt))!;
  const liveCount = () => rows.filter((r) => !r.revokedAt).length;
  return { svc, rows, store, refresh, byToken, liveCount };
}

const HOUR = 3600_000;
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);

describe('refresh tokens', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-29T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('keeps a young refresh token and only renews the access token', async () => {
    const { svc, refresh, liveCount } = setup();
    const { refreshToken } = await svc.issue({ id: 'u1', role: 'user' });
    advance(5 * HOUR);
    const out = await refresh(refreshToken);
    expect(out.accessToken).toBeTruthy();
    expect(out.refreshToken).toBeUndefined();
    expect(liveCount()).toBe(1);
  });

  it('rotates a day-old token and lets a parallel refresh with the old one through', async () => {
    const { svc, refresh } = setup();
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(ROTATE_AFTER_SEC * 1000 + HOUR);
    const a = await refresh(t1);
    expect(a.refreshToken).toBeTruthy();
    advance(REFRESH_GRACE_SEC * 500);
    await expect(refresh(t1)).resolves.toMatchObject({ accessToken: expect.any(String) });
  });

  it('two tabs rotating the same token at once: both stay signed in, one new session', async () => {
    const { svc, refresh, rows, liveCount } = setup();
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(2 * ROTATE_AFTER_SEC * 1000);
    const [a, b] = await Promise.all([refresh(t1), refresh(t1)]);
    expect([a.refreshToken, b.refreshToken].filter(Boolean)).toHaveLength(1);
    expect(a.accessToken && b.accessToken).toBeTruthy();
    expect(rows).toHaveLength(2);
    expect(liveCount()).toBe(1);
  });

  it('redoes a rotation that was claimed but never finished', async () => {
    const { svc, refresh, store } = setup();
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(2 * ROTATE_AFTER_SEC * 1000);
    store.set(`auth:rt-rot:${sha256(t1)}`, JSON.stringify({ u: 'u1', at: Date.now() })); // request died after the claim
    advance(HOUR);
    await expect(refresh(t1)).resolves.toMatchObject({ refreshToken: expect.any(String) });
  });

  it('recovers when the rotated token comes back hours later and its successor was never used', async () => {
    const { svc, refresh, byToken, liveCount } = setup();
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(2 * ROTATE_AFTER_SEC * 1000);
    const lost = await refresh(t1); // response never reached the browser
    advance(6 * HOUR);
    const back = await refresh(t1);
    expect(back.refreshToken).toBeTruthy();
    expect(byToken(lost.refreshToken!).revokedAt).not.toBeNull();
    expect(byToken(back.refreshToken!).revokedAt).toBeNull();
    expect(liveCount()).toBe(1);
  });

  it('ends every session when a copied token comes back after its successor was used', async () => {
    const { svc, refresh, liveCount } = setup();
    await svc.issue({ id: 'u1', role: 'user' }); // another device
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(2 * ROTATE_AFTER_SEC * 1000);
    const t2 = (await refresh(t1)).refreshToken!;
    advance(2 * ROTATE_AFTER_SEC * 1000);
    await refresh(t2); // the real holder moved on
    advance(HOUR);
    await expect(refresh(t1)).rejects.toThrow('Session expired');
    expect(liveCount()).toBe(0);
  });

  it('closes the grace window on sign-out everywhere', async () => {
    const { svc, refresh } = setup();
    const { refreshToken: t1 } = await svc.issue({ id: 'u1', role: 'user' });
    advance(2 * ROTATE_AFTER_SEC * 1000);
    await refresh(t1);
    advance(2);
    await svc.revokeAll('u1');
    await expect(refresh(t1)).rejects.toThrow('Session expired');
  });

  it('rejects a device that was signed out without touching the other devices', async () => {
    const { svc, refresh, byToken, liveCount } = setup();
    await svc.issue({ id: 'u1', role: 'user' });
    const { refreshToken: t1, accessToken } = await svc.issue({ id: 'u1', role: 'user' });
    await svc.revokeById('u1', byToken(t1).id);
    await expect(refresh(t1)).rejects.toThrow('Session expired');
    expect(liveCount()).toBe(1);
    // Its access token stops at once too.
    const claims = await svc.verifyAccess(accessToken);
    await expect(svc.isRevoked(accessToken, claims)).resolves.toBe(true);
  });
});
