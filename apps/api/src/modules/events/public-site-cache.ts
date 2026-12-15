import type { PublicSiteResponse } from '@cardai/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { REDIS, type Redis } from '../../infra/infra.module.js';

const TTL_SEC = 30;
const keyOf = (slug: string) => `site:v1:${slug}`;

/**
 * Built open pages (no guest link, no unlock key), kept briefly: the hottest public read on wedding
 * days. Anything that changes what visitors see calls `forget` AFTER its write; clearing first would
 * let a visit in between store the old page again.
 *
 * Best effort: with Redis down every page is simply built fresh.
 */
@Injectable()
export class PublicSiteCache {
  private readonly logger = new Logger(PublicSiteCache.name);

  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async get(slug: string): Promise<PublicSiteResponse | null> {
    const hit = await this.redis.get(keyOf(slug)).catch(() => null);
    return hit ? (JSON.parse(hit) as PublicSiteResponse) : null;
  }

  async put(slug: string, page: PublicSiteResponse): Promise<void> {
    await this.redis.set(keyOf(slug), JSON.stringify(page), 'EX', TTL_SEC).catch(() => undefined);
  }

  async forget(...slugs: string[]): Promise<void> {
    if (!slugs.length) return;
    await this.redis.del(...slugs.map(keyOf)).catch((err: Error) => this.logger.warn(`Page cache not cleared (it expires in ${TTL_SEC} s): ${err.message}`));
  }
}
