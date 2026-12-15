import { and, eq, events, sql, type Database, type RenderOutput } from '@cardai/db';
import { eventSettingsSchema } from '@cardai/shared';
import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import type { DbExecutor, Tx } from '../../common/db.js';
import { DB, STORAGE, type S3Storage } from '../../infra/infra.module.js';
import { thumbKeyFor } from '../media/image-process.js';
import { ShortLinksService } from '../short-links/short-links.service.js';
import { EventsService } from './events.service.js';
import { PublicSiteCache } from './public-site-cache.js';

/** A checkout opened this recently may still be paid; deleting now would take money for nothing. */
const OPEN_CHECKOUT_MINUTES = 15;
/** Files removed from storage at once: a full photo wall is hundreds of objects. */
const FILE_DELETES_AT_ONCE = 10;
const UUID_PATTERN = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** What an emptied event row keeps: nothing personal, and a slug nobody else will ever want. */
export function blankEvent(eventId: string, word: 'deleted' | 'erased') {
  return {
    title: 'Deleted invitation',
    content: {} as never,
    settings: eventSettingsSchema.parse({}),
    design: null,
    site: null,
    status: 'archived' as const,
    slug: `${word}-${eventId.replaceAll('-', '')}`,
    shortCode: null,
    sitePasswordHash: null,
    updatedAt: new Date(),
  };
}

/**
 * The host deleting their invitation: permanent, and its links are free for anyone at once.
 *
 * The event row itself stays, emptied and marked `deletedAt`, for two reasons: order records
 * (which accounts must keep) point at it, and its render rows are what the free-plan allowance
 * counts, so deleting and re-creating never refills the free downloads.
 */
@Injectable()
export class EventDeletionService {
  private readonly logger = new Logger(EventDeletionService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: S3Storage,
    private readonly events: EventsService,
    private readonly links: ShortLinksService,
    private readonly siteCache: PublicSiteCache,
  ) {}

  async remove(user: AuthUser, eventId: string): Promise<{ ok: true }> {
    const event = await this.events.getOwned(user, eventId, 'owner');
    // Codes are read before the guests and custom link go: they are the cached redirects to drop.
    const [, codes] = await Promise.all([this.refuseIfMoneyPending(this.db, eventId), this.links.codesOfEvent(eventId)]);

    const files = await this.db.transaction(async (tx) => {
      // Locks the row, so a double tap deletes once.
      const [live] = await tx
        .update(events)
        .set({ ...blankEvent(eventId, 'deleted'), deletedAt: new Date() })
        .where(and(eq(events.id, eventId), sql`${events.deletedAt} is null`))
        .returning({ id: events.id });
      if (!live) throw new NotFoundException('Event not found');
      // Again under the row lock: a checkout started since the first look rolls the delete back.
      await this.refuseIfMoneyPending(tx, eventId);
      return this.empty(tx, eventId, event.userId);
    });

    await this.forgetLinks(codes, [event.slug]);
    void this.deleteFiles(files, `Delete ${eventId}`);
    return { ok: true };
  }

  /** Deletes the row as well, for an invitation with no order records. Returns how many files went. */
  async purge(event: { id: string; slug: string; userId: string }): Promise<number> {
    const codes = await this.links.codesOfEvent(event.id);
    const files = await this.db.transaction(async (tx) => {
      const keys = await this.empty(tx, event.id, event.userId);
      await tx.delete(events).where(eq(events.id, event.id));
      return keys;
    });
    await this.forgetLinks(codes, [event.slug]);
    void this.deleteFiles(files, `Purge ${event.id}`);
    return files.length;
  }

  /** Drops the cached redirects and website pages of invitations that are gone. */
  async forgetLinks(codes: string[], slugs: string[]): Promise<void> {
    await Promise.all([this.links.forgetCodes(codes), this.siteCache.forget(...slugs)]).catch((err: unknown) =>
      this.logger.warn({ err }, 'link cache not cleared; it expires within minutes'),
    );
  }

  /**
   * Removes stored files, a few at a time. Call it after the database commit: a failed delete then
   * only leaves an orphaned object. Never throws; `label` names the job in the log.
   */
  async deleteFiles(files: string[], label: string): Promise<void> {
    const keys = [...new Set(files)];
    let next = 0;
    let failed = 0;
    const lane = async () => {
      while (next < keys.length) await this.storage.delete(keys[next++]!).catch(() => void failed++);
    };
    await Promise.all(Array.from({ length: Math.min(FILE_DELETES_AT_ONCE, keys.length) }, lane));
    if (failed) this.logger.warn(`${label}: ${failed} file(s) could not be removed`);
  }

  private async refuseIfMoneyPending(db: DbExecutor, eventId: string): Promise<void> {
    const res = await db.execute(sql`
      select
        exists(select 1 from print_orders where event_id = ${eventId} and status not in ('delivered', 'cancelled')) as printing,
        exists(select 1 from orders where event_id = ${eventId} and status = 'created'
               and created_at > now() - make_interval(mins => ${OPEN_CHECKOUT_MINUTES})) as paying`);
    const row = res.rows[0] as { printing: boolean; paying: boolean } | undefined;
    if (row?.printing) {
      throw new ConflictException('A print order for this invitation is still in progress. You can delete it after the order is delivered or cancelled.');
    }
    if (row?.paying) {
      throw new ConflictException(`A payment for this invitation was started a moment ago. Try again in ${OPEN_CHECKOUT_MINUTES} minutes.`);
    }
  }

  /**
   * Removes everything hanging off the event (guests, replies, gifts, files, links…) and returns the
   * storage keys to delete once the transaction commits. The event row itself is the caller's: a
   * host's delete blanks it, erasing an account deletes or blanks it.
   */
  async empty(tx: Tx, eventId: string, ownerId: string): Promise<string[]> {
    // First, while co-hosts and files are still listed: it decides which files survive.
    await this.detachAssetsUsedElsewhere(tx, eventId, ownerId);

    // Reads each row's files under the same lock that empties it, so a render finishing right now
    // can't slip its files in between. Unfinished renders count as made (not failed), or deleting
    // would hand the free download back.
    const made = await tx.execute(sql`
      with old as (select id, outputs from renders where event_id = ${eventId} for update)
      update renders r
         set status = case when r.status in ('queued', 'processing') then 'completed' else r.status end,
             completed_at = coalesce(r.completed_at, now()), outputs = '[]'::jsonb, notify = null, error = null
        from old where r.id = old.id
      returning old.outputs`);

    // One round trip for the rest. AI cost rows stay for spend reports; the words people typed do not.
    const assets = await tx.execute(sql`
      with a as (delete from rsvps where event_id = ${eventId}),
           b as (delete from site_gifts where event_id = ${eventId}),
           c as (delete from site_wishes where event_id = ${eventId}),
           d as (delete from site_updates where event_id = ${eventId}),
           e as (delete from site_visitors where event_id = ${eventId}),
           f as (delete from invitation_daily where event_id = ${eventId}),
           g as (delete from guests where event_id = ${eventId}),
           h as (delete from short_aliases where event_id = ${eventId}),
           i as (delete from event_members where event_id = ${eventId}),
           j as (delete from event_functions where event_id = ${eventId}),
           k as (update ai_generations set input = '{}'::jsonb, output = null, error = null where event_id = ${eventId}),
           l as (delete from event_feedback where event_id = ${eventId}),
           m as (delete from event_review_links where event_id = ${eventId})
      delete from media_assets where event_id = ${eventId} returning storage_key as key`);

    return [
      ...(assets.rows as Array<{ key: string }>).flatMap(({ key }) => [key, thumbKeyFor(key)]),
      ...(made.rows as Array<{ outputs: RenderOutput[] }>).flatMap((r) => r.outputs.map((o) => o.key)),
    ];
  }

  /**
   * Files that another invitation, a saved design or a published catalog design still points at (by
   * asset id, which is also part of the file's URL) are detached, so they are not deleted. The
   * designs of whoever could have copied them (owner, co-hosts, uploaders) are read once, however
   * many files there are.
   */
  private async detachAssetsUsedElsewhere(tx: Tx, eventId: string, ownerId: string): Promise<void> {
    await tx.execute(sql`
      with people as (
        select ${ownerId}::uuid as id
        union select user_id from event_members where event_id = ${eventId} and user_id is not null
        union select user_id from media_assets where event_id = ${eventId}
      ),
      docs as (
        select concat_ws(' ', content::text, settings::text, design::text, site::text) as body
          from events where user_id in (select id from people) and id <> ${eventId} and deleted_at is null
        union all select design::text from user_templates where user_id in (select id from people)
        union all select design::text from catalog_templates
      ),
      used as (
        select distinct m.hit[1] as id from docs, regexp_matches(docs.body, ${UUID_PATTERN}, 'g') as m(hit)
      )
      update media_assets set event_id = null where event_id = ${eventId} and id::text in (select id from used)`);
  }
}
