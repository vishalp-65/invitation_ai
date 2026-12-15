import { afterEach, describe, expect, it, vi } from 'vitest';
import { TtlCache } from './ttl-cache.js';

afterEach(() => vi.useRealTimers());

describe('TtlCache', () => {
  it('loads once for a burst, then again only after the time is up', async () => {
    vi.useFakeTimers();
    let n = 0;
    const cache = new TtlCache(1000, async () => ++n);
    expect(await Promise.all([cache.get(), cache.get(), cache.get()])).toEqual([1, 1, 1]);
    vi.advanceTimersByTime(999);
    expect(await cache.get()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(await cache.get()).toBe(2);
  });

  it('does not keep a value whose load started before clear()', async () => {
    const waiting: Array<(v: string) => void> = [];
    const cache = new TtlCache(60_000, () => new Promise<string>((r) => waiting.push(r)));
    const before = cache.get();
    cache.clear();
    const after = cache.get();
    waiting[1]!('new');
    expect(await after).toBe('new');
    waiting[0]!('old');
    expect(await before).toBe('old');
    expect(await cache.get()).toBe('new');
  });

  it('tries again after a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValue('ok');
    const cache = new TtlCache(60_000, load);
    await expect(cache.get()).rejects.toThrow('db down');
    expect(await cache.get()).toBe('ok');
  });

  it('gives the expired value as a fallback until cleared', async () => {
    const cache = new TtlCache(0, async () => 'v');
    expect(cache.last()).toBeNull();
    await cache.get();
    expect(cache.last()).toBe('v');
    cache.clear();
    expect(cache.last()).toBeNull();
  });
});
