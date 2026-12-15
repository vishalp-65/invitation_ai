import type { Database } from '@cardai/db';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SQL } from 'drizzle-orm';
import { DB_READ, REDIS, type Redis } from '../../infra/infra.module.js';

const CACHE_SEC = 60;

/**
 * Where admin reports read from: the read replica when one is configured, with each finished report
 * kept in Redis. Dashboards are read far more often than the numbers change, so a report is computed
 * at most once a minute and shared by all admins; a busy console never loads the database.
 */
@Injectable()
export class AdminReportStore {
  private readonly logger = new Logger(AdminReportStore.name);

  constructor(
    @Inject(DB_READ) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async rows<T>(q: SQL): Promise<T[]> {
    return (await this.db.execute(q)).rows as T[];
  }

  /** Bump the version in the key when a report changes shape. */
  async cached<T>(key: string, build: () => Promise<T>, ttlSec = CACHE_SEC): Promise<T> {
    const k = `admin:stats:v4:${key}`;
    const hit = await this.redis.get(k).catch(() => null);
    if (hit) return JSON.parse(hit) as T;
    const value = await build();
    void this.redis.set(k, JSON.stringify(value), 'EX', ttlSec).catch((e: Error) => this.logger.warn(`stats cache: ${e.message}`));
    return value;
  }
}
