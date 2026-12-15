import {
  activityDaily,
  analyticsEvents,
  and,
  dataRequests,
  eq,
  events,
  inArray,
  mediaAssets,
  sessions,
  sql,
  users,
  userTemplates,
  visitorAttribution,
  type Database,
} from '@cardai/db';
import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import { disabledKey } from '../../common/guards.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { AuditService } from '../audit/audit.service.js';
import { ACCESS_TTL_SEC, TokenService } from '../auth/token.service.js';
import { blankEvent, EventDeletionService } from '../events/event-deletion.service.js';
import { thumbKeyFor } from '../media/image-process.js';
import { ShortLinksService } from '../short-links/short-links.service.js';

/**
 * Right to erasure (DPDP). Deletes invitations, guests, RSVPs, files, sessions and analytics, and
 * scrubs the profile. Paid orders stay (amounts and dates only) because tax law requires invoices
 * to be kept; their invitations are blanked instead of deleted.
 */
@Injectable()
export class AccountErasureService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly tokens: TokenService,
    private readonly deletion: EventDeletionService,
    private readonly links: ShortLinksService,
    private readonly audit: AuditService,
  ) {}

  async eraseUser(admin: AuthUser, userId: string) {
    if (userId === admin.id) throw new ForbiddenException('You cannot erase your own account here.');
    const result = await this.erase(userId);
    this.audit.log(admin, 'dpdp.erase', userId, { invitationsDeleted: result.invitationsDeleted, invitationsBlanked: result.invitationsBlanked, files: result.files });
    return result;
  }

  /** The person deleting their own account (Settings → Delete account, confirmed by an emailed code). */
  async eraseOwnAccount(userId: string) {
    await this.db.insert(dataRequests).values({ userId, kind: 'erasure', note: 'Self-service deletion' });
    const result = await this.erase(userId);
    this.audit.log(null, 'dpdp.self-erase', userId, { invitationsDeleted: result.invitationsDeleted, invitationsBlanked: result.invitationsBlanked, files: result.files });
    return result;
  }

  private async erase(userId: string) {
    const [user] = await this.db.select({ role: users.role }).from(users).where(eq(users.id, userId));
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'admin') throw new ForbiddenException('Remove admin access before erasing this account.');

    const own = await this.db
      .select({
        id: events.id,
        slug: events.slug,
        // Invitations with orders or print orders are kept (blanked): those records must stay.
        // (Names written out: in a one-table select Drizzle drops the table, and a bare "id" here means the order's.)
        hasOrders: sql<boolean>`(exists (select 1 from orders o where o.event_id = events.id) or exists (select 1 from print_orders p where p.event_id = events.id))`,
      })
      .from(events)
      .where(eq(events.userId, userId));
    const keep = own.filter((e) => e.hasOrders).map((e) => e.id);
    const deletable = own.filter((e) => !e.hasOrders).map((e) => e.id);
    // Read before they go: the cached redirects to drop afterwards.
    const codes = (await Promise.all(own.map((e) => this.links.codesOfEvent(e.id)))).flat();

    const files = await this.db.transaction(async (tx) => {
      const keys: string[] = [];
      for (const e of own) keys.push(...(await this.deletion.empty(tx, e.id, userId)));
      for (const id of keep) {
        await tx
          .update(events)
          .set({ ...blankEvent(id, 'erased'), title: 'Erased invitation', suspendedAt: sql`coalesce(${events.suspendedAt}, now())`, suspendedReason: 'Erased on request' })
          .where(eq(events.id, id));
      }
      if (deletable.length) await tx.delete(events).where(inArray(events.id, deletable));
      // The rest of their library: files in no invitation, or used by more than one.
      const library = await tx.delete(mediaAssets).where(eq(mediaAssets.userId, userId)).returning({ key: mediaAssets.storageKey });
      keys.push(...library.flatMap(({ key }) => [key, thumbKeyFor(key)]));
      await tx.delete(sessions).where(eq(sessions.userId, userId));
      await tx.delete(analyticsEvents).where(eq(analyticsEvents.userId, userId));
      await tx.delete(activityDaily).where(eq(activityDaily.userId, userId));
      await tx.delete(visitorAttribution).where(eq(visitorAttribution.userId, userId));
      await tx.delete(userTemplates).where(eq(userTemplates.userId, userId));
      await tx
        .update(users)
        .set({
          name: null,
          email: `erased-${userId}@erased.invalid`,
          emailVerifiedAt: null,
          phone: null,
          googleSub: null,
          passwordHash: null,
          avatarUrl: null,
          adminNote: null,
          marketingEmails: false,
          productEmails: false,
          whatsappOffers: false,
          whatsappUpdates: false,
          referredEventId: null,
          disabledAt: new Date(),
          role: 'user',
          adminScopes: [],
        })
        .where(eq(users.id, userId));
      await tx
        .update(dataRequests)
        .set({ status: 'done', completedAt: new Date() })
        .where(and(eq(dataRequests.userId, userId), eq(dataRequests.kind, 'erasure'), eq(dataRequests.status, 'open')));
      return keys;
    });

    await this.redis.set(disabledKey(userId), '1', 'EX', ACCESS_TTL_SEC + 60);
    await this.tokens.revokeAll(userId);
    await this.deletion.forgetLinks(codes, own.map((e) => e.slug));
    void this.deletion.deleteFiles(files, `Erasure ${userId}`);
    return { ok: true, invitationsDeleted: deletable.length, invitationsBlanked: keep.length, files: files.length };
  }
}
