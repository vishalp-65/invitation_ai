import { randomUUID } from 'node:crypto';
import { Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { Redis } from '@cardai/infra';

const CHANNEL = 'cache:invalidate';

/** Names of the in-process caches that admin writes invalidate. */
export type CacheName = 'flags' | 'offers' | 'templates' | 'filter-tags' | 'music';

/**
 * Keeps in-process caches in step across API instances. A service calls `publish(name)` after an
 * admin write: its own handler runs at once, and every other instance gets the name over Redis
 * pub/sub and drops its copy too (before, they served stale data until their TTL ran out).
 *
 * Best effort: if Redis is down the local cache is still cleared and the short TTLs bound the
 * staleness elsewhere. Messages from this instance are ignored on receipt (already handled).
 *
 * Provided by InfraModule as a factory, so this file does not import the module that imports it.
 */
export class CacheBus implements OnApplicationShutdown {
  private readonly log = new Logger(CacheBus.name);
  private readonly instance = randomUUID();
  private readonly handlers = new Map<CacheName, Array<() => void>>();
  private sub: Redis | null = null;

  constructor(private readonly redis: Redis) {}

  on(name: CacheName, fn: () => void) {
    const list = this.handlers.get(name) ?? [];
    list.push(fn);
    this.handlers.set(name, list);
    this.ensureSubscribed();
  }

  publish(name: CacheName) {
    this.run(name);
    void this.redis.publish(CHANNEL, JSON.stringify({ name, from: this.instance })).catch((e: Error) => this.log.warn(`publish ${name} failed: ${e.message}`));
  }

  private run(name: CacheName) {
    for (const fn of this.handlers.get(name) ?? []) {
      try {
        fn();
      } catch (e) {
        this.log.error(`cache handler ${name} threw: ${(e as Error).message}`);
      }
    }
  }

  /** A subscribed connection can do nothing else, so it is a separate one, opened on first use. */
  private ensureSubscribed() {
    if (this.sub || typeof this.redis.duplicate !== 'function') return;
    const sub = this.redis.duplicate();
    this.sub = sub;
    sub.on('message', (channel: string, raw: string) => {
      if (channel !== CHANNEL) return;
      try {
        const msg = JSON.parse(raw) as { name?: CacheName; from?: string };
        if (msg.name && msg.from !== this.instance) this.run(msg.name);
      } catch {
        /* ignore malformed */
      }
    });
    sub.subscribe(CHANNEL).catch((e: Error) => this.log.warn(`subscribe failed: ${e.message}`));
  }

  async onApplicationShutdown() {
    await this.sub?.quit().catch(() => undefined);
  }
}
