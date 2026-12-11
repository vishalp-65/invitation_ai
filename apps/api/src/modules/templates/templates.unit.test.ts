import { BUILTIN_TEMPLATES, hydrateTemplates, type CompactTemplate } from '@cardai/shared';
import { describe, expect, it, vi } from 'vitest';
import type { FilterTagsService } from '../filter-tags/filter-tags.module.js';
import { CacheBus } from '../../infra/cache-bus.js';
import { TemplatesService, type AdminTemplate } from './templates.service.js';

// The real module reads the environment (DB, Redis) on import.
vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB') }));
vi.mock('../filter-tags/filter-tags.module.js', () => ({ FilterTagsService: class {} }));

const fakeTags = { onChange: vi.fn(), annotate: vi.fn(async (x: unknown) => x) } as unknown as FilterTagsService;

/** A service whose DB load is replaced by a counter over the built-in catalogue. */
function service(delayMs = 0) {
  // A real bus over a Redis stub: publish runs the local handler (no subscriber without duplicate()).
  const svc = new TemplatesService({} as never, fakeTags, new CacheBus({ publish: async () => 0 } as never));
  const items: AdminTemplate[] = BUILTIN_TEMPLATES.map((t, i) => ({ ...t, hidden: i === 1, featured: i === 5, uses: i }));
  const load = vi.fn(() => new Promise<AdminTemplate[]>((r) => setTimeout(() => r(items), delayMs)));
  (svc as unknown as { load: typeof load }).load = load;
  return { svc, load, items };
}

describe('TemplatesService cache', () => {
  it('runs one load for a burst of requests and reuses it', async () => {
    const { svc, load } = service(5);
    await Promise.all([svc.all(), svc.all(), svc.listBody({}, true), svc.resolve(BUILTIN_TEMPLATES[0]!.id)]);
    await svc.all();
    expect(load).toHaveBeenCalledTimes(1);
    svc.invalidate();
    await svc.all();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('hides hidden designs, puts featured first, and still resolves hidden ones', async () => {
    const { svc, items } = service();
    const all = await svc.all();
    expect(all[0]!.id).toBe(items[5]!.id);
    expect(all.some((t) => t.id === items[1]!.id)).toBe(false);
    await expect(svc.resolve(items[1]!.id)).resolves.toMatchObject({ id: items[1]!.id });
    await expect(svc.resolve('nope')).rejects.toThrow('not found');
  });

  it('serialises a list once and gives a stable ETag', async () => {
    const { svc } = service();
    const a = await svc.listBody({ eventType: 'wedding' }, true);
    const b = await svc.listBody({ eventType: 'wedding' }, true);
    expect(b).toBe(a);
    expect(a.etag).toMatch(/^W\/".+"$/);
    expect((await svc.listBody({}, true)).etag).not.toBe(a.etag);
  });

  it('compact lists are much smaller and hydrate back to the full list', async () => {
    const { svc } = service();
    const full = await svc.listBody({}, false);
    const compact = await svc.listBody({}, true);
    expect(compact.body.length).toBeLessThan(full.body.length / 4);
    const byId = new Map(BUILTIN_TEMPLATES.map((t) => [t.id, t]));
    const { items, missing } = hydrateTemplates((JSON.parse(compact.body) as { items: CompactTemplate[] }).items, (id) => byId.get(id));
    expect(missing).toEqual([]);
    expect(items.map((t) => t.id)).toEqual((JSON.parse(full.body) as { items: { id: string }[] }).items.map((t) => t.id));
  });
});

describe('CacheBus', () => {
  it('runs local handlers on publish and ignores its own messages from Redis', async () => {
    const published: string[] = [];
    let onMessage: ((channel: string, raw: string) => void) | undefined;
    const sub = { on: (_e: string, fn: typeof onMessage) => (onMessage = fn), subscribe: async () => 1, quit: async () => 'OK' };
    const redis = { publish: async (_c: string, m: string) => (published.push(m), 1), duplicate: () => sub };
    const bus = new CacheBus(redis as never);
    const hits: string[] = [];
    bus.on('offers', () => hits.push('offers'));
    bus.publish('offers');
    expect(hits).toEqual(['offers']);
    // Its own message comes back from Redis: already handled, so ignored.
    onMessage!('cache:invalidate', published[0]!);
    expect(hits).toEqual(['offers']);
    // Another instance's message runs the handler.
    onMessage!('cache:invalidate', JSON.stringify({ name: 'offers', from: 'other' }));
    expect(hits).toEqual(['offers', 'offers']);
  });
});
