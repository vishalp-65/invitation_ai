import { and, eq, eventMembers, events, guests, invitationDaily, siteVisitors, sql, type Database } from '@cardai/db';
import { FREE_PLAN, siteTier } from '@cardai/shared';
import { Inject, Injectable } from '@nestjs/common';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { MailService } from '../mail/mail.service.js';
import type { SiteEventRow } from './sites.service.js';

/** One open of an invitation website. */
export interface SiteView {
  ip: string;
  guestToken?: string;
  userAgent?: string;
  /** The browser's first-party id. */
  visitor?: string;
  /** Signed-in viewer, if any. */
  userId?: string;
}

/** Who opened an invitation website: view counts, daily numbers and the free plan's visitor limit. */
@Injectable()
export class SiteVisitorsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly entitlements: EntitlementsService,
    private readonly mail: MailService,
  ) {}

  /** Counts a view at most once per IP per hour per event/guest to keep numbers honest. */
  async recordView(event: SiteEventRow, view: SiteView): Promise<void> {
    const { ip, guestToken } = view;
    // Unique people first: friends on one wedding Wi-Fi share an IP, so this can't wait for the IP dedupe below.
    const visitorId = guestToken ? `g:${guestToken}` : view.visitor ? `b:${view.visitor}` : null;
    if (visitorId) await this.countVisitor(event, visitorId, view.userId).catch(() => undefined);
    const dedupeKey = `view:${event.id}:${guestToken ?? '-'}:${ip}`;
    if (!(await this.redis.set(dedupeKey, '1', 'EX', 3600, 'NX'))) return;

    // Guest-side numbers per day (India time): opens, personal-link opens, from WhatsApp, on phones.
    const ua = view.userAgent ?? '';
    const whatsapp = /WhatsApp/i.test(ua) ? 1 : 0;
    const mobile = /mobi|iphone|android/i.test(ua) ? 1 : 0;
    void this.db
      .insert(invitationDaily)
      .values({ eventId: event.id, day: sql`(now() at time zone 'Asia/Kolkata')::date`, views: 1, guestViews: guestToken ? 1 : 0, whatsappViews: whatsapp, mobileViews: mobile })
      .onConflictDoUpdate({
        target: [invitationDaily.eventId, invitationDaily.day],
        set: {
          views: sql`${invitationDaily.views} + 1`,
          guestViews: sql`${invitationDaily.guestViews} + excluded.guest_views`,
          whatsappViews: sql`${invitationDaily.whatsappViews} + excluded.whatsapp_views`,
          mobileViews: sql`${invitationDaily.mobileViews} + excluded.mobile_views`,
        },
      })
      .catch(() => undefined);

    await this.db.update(events).set({ viewCount: sql`${events.viewCount} + 1` }).where(eq(events.id, event.id));
    if (guestToken) {
      await this.db
        .update(guests)
        .set({
          viewCount: sql`${guests.viewCount} + 1`,
          firstViewedAt: sql`COALESCE(${guests.firstViewedAt}, now())`,
          lastViewedAt: new Date(),
        })
        .where(and(eq(guests.token, guestToken), eq(guests.eventId, event.id)));
    }
  }

  /**
   * Free website past its limit, for this visitor: true unless they were among the first
   * FREE_PLAN.siteVisitors people. One small read, and only for free sites.
   */
  async overLimit(eventId: string, visitorId: string | null): Promise<boolean> {
    const [row] = await this.db
      .select({
        count: events.visitorCount,
        n: visitorId
          ? sql<number | null>`(select ${siteVisitors.n} from ${siteVisitors} where ${siteVisitors.eventId} = ${events.id} and ${siteVisitors.visitorId} = ${visitorId})`
          : sql<number | null>`null`,
      })
      .from(events)
      .where(eq(events.id, eventId));
    if (!row || row.count < FREE_PLAN.siteVisitors) return false;
    return row.n === null || Number(row.n) > FREE_PLAN.siteVisitors;
  }

  /**
   * Counts one person (once ever) per website. Personal links count by guest; everyone else by
   * the browser id. The family's own previews never count. Emails the owner of a free site as
   * it nears and reaches the limit.
   */
  private async countVisitor(event: SiteEventRow, visitorId: string, userId?: string): Promise<void> {
    if (userId && (userId === event.userId || (await this.isMember(event.id, userId)))) return;
    // Bumps the counter only for a new person and records their arrival order, in one statement.
    const { rows } = await this.db.execute<{ n: number }>(sql`
      with bump as (
        update events set visitor_count = visitor_count + 1
        where id = ${event.id}
          and not exists (select 1 from site_visitors where event_id = ${event.id} and visitor_id = ${visitorId})
        returning visitor_count
      )
      insert into site_visitors (event_id, visitor_id, n)
      select ${event.id}, ${visitorId}, visitor_count from bump
      on conflict do nothing
      returning n`);
    const n = Number(rows[0]?.n ?? 0);
    if (n !== FREE_PLAN.siteVisitorsWarnAt && n !== FREE_PLAN.siteVisitors) return;
    if (siteTier((await this.entitlements.forEvent(event.id)).features) !== 'free') return;
    const reached = n === FREE_PLAN.siteVisitors;
    await this.mail.toUser(
      event.userId,
      'site.visitor_limit',
      (u) => ({ name: u.name, eventTitle: event.title, eventId: event.id, visitors: n, limit: FREE_PLAN.siteVisitors, reached }),
      { key: `${event.id}-${reached ? 'reached' : 'warn'}` },
    );
  }

  private async isMember(eventId: string, userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: eventMembers.id })
      .from(eventMembers)
      .where(and(eq(eventMembers.eventId, eventId), eq(eventMembers.userId, userId)))
      .limit(1);
    return Boolean(row);
  }
}
