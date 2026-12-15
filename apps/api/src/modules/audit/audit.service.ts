import { adminAuditLog, type Database } from '@cardai/db';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { DB } from '../../infra/infra.module.js';

export interface AuditEntry {
  action: string;
  /** Id (or code) of the thing changed; none for bulk actions. */
  target?: string;
  details?: Record<string, unknown>;
}

/**
 * The admin log: who changed what. Writes are not waited for, so a logging problem never fails the
 * action itself; it shows up in the server log instead.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  /** `admin` is null for changes the system or the account's own user made. */
  log(admin: { id: string } | null, action: string, target?: string, details?: Record<string, unknown>): void {
    this.logAll(admin, [{ action, target, details }]);
  }

  /** Several entries in one insert. */
  logAll(admin: { id: string } | null, entries: AuditEntry[]): void {
    if (!entries.length) return;
    void this.db
      .insert(adminAuditLog)
      .values(entries.map((e) => ({ adminId: admin?.id ?? null, ...e })))
      .catch((err: Error) => this.logger.warn(`Audit log failed (${entries[0]!.action}): ${err.message}`));
  }
}
