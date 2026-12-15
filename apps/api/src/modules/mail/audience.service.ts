import { and, asc, eq, gt, isNotNull, isNull, or, sql, users, type Database, type SQL } from '@cardai/db';
import {
  DEFAULT_TIME_ZONE,
  notificationConsent,
  type AudiencePreviewDto,
  type NotificationChannel,
  type AudienceSpec,
  type InvitationReportItem,
  type NotificationConsent,
  type NotificationType,
} from '@cardai/shared';
import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../../infra/infra.module.js';
import { MailService } from './mail.service.js';
import { toLocale, type MailLocale } from './templates/index.js';

/** One person a notification goes to, with what the `{{variables}}` need. */
export interface AudienceMember {
  id: string;
  /** Null for WhatsApp-only people. */
  email: string | null;
  phone: string | null;
  /** Which channels this person gets the notification on (decided by consent and the channel choice). */
  viaEmail: boolean;
  viaWhatsApp: boolean;
  name: string | null;
  locale: MailLocale;
  paid: boolean;
  invitationCount: number;
  latestInvitation: string | null;
}

/** Max invitations listed in one analytics report (most relevant first). */
const REPORT_MAX_EVENTS = 3;

const list = (values: string[]) =>
  sql.join(
    values.map((v) => sql`${v}`),
    sql`, `,
  );

/**
 * Who a notification may reach. Two layers, ANDed:
 * - consent, from the notification type: offers need the opt-in and the frequency cap, product
 *   updates need `product_emails`, service notices only need a working, verified address;
 * - the segment the admin picked (paid, inactive 30 days, event next week, specific people…).
 * Suppressed (bounced / complained) and disabled accounts are never included.
 */
@Injectable()
export class AudienceService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly mail: MailService,
  ) {}

  /** A verified, enabled, unsuppressed address. */
  reachableWhere(): SQL {
    return and(
      isNotNull(users.email),
      isNotNull(users.emailVerifiedAt),
      isNull(users.disabledAt),
      sql`not exists (select 1 from email_suppressions s where s.email = lower(${users.email}))`,
    )!;
  }

  consentWhere(consent: NotificationConsent): SQL {
    const base = this.reachableWhere();
    switch (consent) {
      case 'marketing':
        return and(
          base,
          eq(users.marketingEmails, true),
          sql`(${users.lastMarketingAt} is null or ${users.lastMarketingAt} < now() - make_interval(days => ${this.mail.marketingGapDays}))`,
        )!;
      case 'updates':
        return and(base, eq(users.productEmails, true))!;
      case 'service':
        return base;
    }
  }

  segmentWhere(spec: AudienceSpec): SQL | undefined {
    const days = Math.max(1, Math.min(365, spec.days ?? 30));
    const since = sql`now() - make_interval(days => ${days})`;
    const paid = sql`exists (select 1 from orders o where o.user_id = ${users.id} and o.status = 'paid')`;
    const hasInvitation = sql`exists (select 1 from events e where e.user_id = ${users.id} and e.deleted_at is null)`;
    const lastActive = sql`coalesce(${users.lastSeenAt}, ${users.createdAt})`;
    const eventIn = (from: SQL, to: SQL) =>
      sql`exists (select 1 from events e join event_functions f on f.event_id = e.id where e.user_id = ${users.id} and e.deleted_at is null and e.suspended_at is null and f.starts_at >= ${from} and f.starts_at < ${to})`;

    let seg: SQL | undefined;
    switch (spec.segment) {
      case 'all':
        seg = undefined;
        break;
      case 'paid':
        seg = paid;
        break;
      case 'free':
        seg = sql`not ${paid}`;
        break;
      case 'active':
        seg = sql`${lastActive} >= ${since}`;
        break;
      case 'inactive':
        seg = sql`${lastActive} < ${since}`;
        break;
      case 'new':
        seg = sql`${users.createdAt} >= ${since}`;
        break;
      case 'with_invitation':
        seg = hasInvitation;
        break;
      case 'no_invitation':
        seg = sql`not ${hasInvitation}`;
        break;
      case 'upcoming_event':
        seg = eventIn(sql`now()`, sql`now() + make_interval(days => ${days})`);
        break;
      case 'past_event':
        seg = eventIn(since, sql`now()`);
        break;
      case 'designers':
        seg = sql`(${users.role} = 'designer' or exists (select 1 from designer_profiles d where d.user_id = ${users.id} and d.status = 'approved'))`;
        break;
      case 'admins':
        seg = eq(users.role, 'admin');
        break;
      case 'emails':
        seg = spec.emails?.length ? sql`lower(${users.email}) in (${list(spec.emails.map((e) => e.toLowerCase()))})` : sql`false`;
        break;
    }
    const locale = spec.locale === 'hi' ? eq(users.locale, 'hi') : spec.locale === 'en' ? sql`${users.locale} <> 'hi'` : undefined;
    return and(seg, locale);
  }

  /**
   * WhatsApp reachability: a proven number (`users.phone` is only set once verified) on an enabled
   * account. Offers need the WhatsApp opt-in and share the email frequency cap; everything else,
   * service notices included, stops when the person turns WhatsApp updates off or replies STOP.
   */
  whatsappWhere(consent: NotificationConsent): SQL {
    const base = and(isNotNull(users.phone), isNull(users.disabledAt))!;
    if (consent === 'marketing') {
      return and(
        base,
        eq(users.whatsappOffers, true),
        sql`(${users.lastMarketingAt} is null or ${users.lastMarketingAt} < now() - make_interval(days => ${this.mail.marketingGapDays}))`,
      )!;
    }
    return and(base, eq(users.whatsappUpdates, true))!;
  }

  /** Per-channel conditions for a type + channel choice. `email_else_whatsapp` uses WhatsApp only where email can't go. */
  routes(type: NotificationType, channel: NotificationChannel = 'email'): { email: SQL; whatsapp: SQL } {
    const consent = notificationConsent(type);
    const email = this.consentWhere(consent);
    const wa = this.whatsappWhere(consent);
    switch (channel) {
      case 'email':
        return { email, whatsapp: sql`false` };
      case 'whatsapp':
        return { email: sql`false`, whatsapp: wa };
      case 'both':
        return { email, whatsapp: wa };
      case 'email_else_whatsapp':
        return { email, whatsapp: and(wa, sql`not (${email})`)! };
    }
  }

  where(spec: AudienceSpec, type: NotificationType, channel: NotificationChannel = 'email'): SQL {
    const r = this.routes(type, channel);
    return and(or(r.email, r.whatsapp), this.segmentWhere(spec))!;
  }

  count(spec: AudienceSpec, type: NotificationType, channel: NotificationChannel = 'email'): Promise<number> {
    return this.db.$count(users, this.where(spec, type, channel));
  }

  /** Count (in total and per channel), a few names, and how many in the segment are left out by consent / the cap. */
  async preview(spec: AudienceSpec, type: NotificationType, channel: NotificationChannel = 'email'): Promise<AudiencePreviewDto> {
    const where = this.where(spec, type, channel);
    const r = this.routes(type, channel);
    const seg = this.segmentWhere(spec);
    const anyContact = or(this.reachableWhere(), and(isNotNull(users.phone), isNull(users.disabledAt)));
    const [count, email, whatsapp, inSegment, sample] = await Promise.all([
      this.db.$count(users, where),
      this.db.$count(users, and(r.email, seg)),
      this.db.$count(users, and(r.whatsapp, seg)),
      this.db.$count(users, and(anyContact, seg)),
      this.db
        .select({ email: users.email, phone: users.phone, name: users.name })
        .from(users)
        .where(where)
        .orderBy(sql`${users.lastSeenAt} desc nulls last`)
        .limit(6),
    ]);
    return {
      count,
      email,
      whatsapp,
      excluded: Math.max(inSegment - count, 0),
      sample: sample.map((s) => ({ email: s.email ?? s.phone ?? '', name: s.name })),
    };
  }

  /** Next page of recipients in id order (keyset pagination, cheap on any audience size). */
  async page(where: SQL, cursor: string | undefined, limit: number, route?: { email: SQL; whatsapp: SQL }): Promise<AudienceMember[]> {
    return this.members(cursor ? and(where, gt(users.id, cursor))! : where, limit, route);
  }

  /** `route` decides each person's channels; without it, email only (where they have an address). */
  async members(where: SQL, limit: number, route?: { email: SQL; whatsapp: SQL }): Promise<AudienceMember[]> {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        viaEmail: sql<boolean>`coalesce(${route ? route.email : isNotNull(users.email)}, false)`,
        viaWhatsApp: sql<boolean>`coalesce(${route ? route.whatsapp : sql`false`}, false)`,
        name: users.name,
        locale: users.locale,
        paid: sql<boolean>`exists (select 1 from orders o where o.user_id = ${users.id} and o.status = 'paid')`,
        invitationCount: sql<number>`(select count(*)::int from events e where e.user_id = ${users.id} and e.deleted_at is null)`,
        latestInvitation: sql<string | null>`(select e.title from events e where e.user_id = ${users.id} and e.deleted_at is null order by e.created_at desc limit 1)`,
      })
      .from(users)
      .where(where)
      .orderBy(asc(users.id))
      .limit(limit);
    return rows.map((r) => ({ ...r, viaEmail: !!r.viaEmail && !!r.email, viaWhatsApp: !!r.viaWhatsApp && !!r.phone, locale: toLocale(r.locale), invitationCount: Number(r.invitationCount) }));
  }

  /**
   * Invitation analytics for many hosts in one query: their published invitations that are
   * upcoming or ended in the last two weeks, with views in the period, people reached, guest-link
   * opens, RSVPs (one answer per person, their best across functions) and new wishes.
   */
  async reports(userIds: string[], days: number, onlyEventId?: string): Promise<Map<string, InvitationReportItem[]>> {
    const out = new Map<string, InvitationReportItem[]>();
    if (!userIds.length) return out;
    const rows = (
      await this.db.execute(sql`
        with ev as (
          select e.id, e.user_id, e.title, coalesce(e.settings ->> 'timezone', ${DEFAULT_TIME_ZONE}) as timezone, e.view_count, e.visitor_count,
            (select min(f.starts_at) from event_functions f where f.event_id = e.id and f.starts_at >= now() - interval '1 day') as next_at,
            (select max(f.starts_at) from event_functions f where f.event_id = e.id) as last_at
          from events e
          where e.user_id in (${list(userIds)})
            and e.deleted_at is null and e.suspended_at is null
            and ${onlyEventId ? sql`e.id = ${onlyEventId}` : sql`e.status = 'published'`}
        )
        select ev.id, ev.user_id, ev.title, ev.timezone, ev.view_count::int as total_views, ev.visitor_count::int as visitors,
          coalesce(ev.next_at, ev.last_at) as event_at,
          coalesce((select sum(d.views) from invitation_daily d
                    where d.event_id = ev.id and d.day > ((now() at time zone 'Asia/Kolkata')::date - ${days}::int)), 0)::int as period_views,
          (select count(*) from guests g where g.event_id = ev.id)::int as guests,
          (select count(*) from guests g where g.event_id = ev.id and g.first_viewed_at is not null)::int as guests_opened,
          (select count(*) from site_wishes w where w.event_id = ev.id and not w.hidden and w.created_at >= now() - make_interval(days => ${days}))::int as new_wishes,
          coalesce(r.attending, 0)::int as attending, coalesce(r.headcount, 0)::int as headcount,
          coalesce(r.declined, 0)::int as declined, coalesce(r.maybe, 0)::int as maybe
        from ev
        left join lateral (
          select count(*) filter (where best = 3) as attending,
                 sum(pax) filter (where best = 3) as headcount,
                 count(*) filter (where best = 1) as declined,
                 count(*) filter (where best = 2) as maybe
          from (
            select max(case rs.status when 'yes' then 3 when 'maybe' then 2 else 1 end) as best,
                   max(case when rs.status = 'yes' then rs.headcount end) as pax
            from rsvps rs where rs.event_id = ev.id
            group by coalesce(rs.guest_id::text, rs.phone, lower(rs.name))
          ) people
        ) r on true
        where ${onlyEventId ? sql`true` : sql`coalesce(ev.last_at, now()) >= now() - interval '14 days'`}
        order by ev.user_id, (ev.next_at is null), coalesce(ev.next_at, ev.last_at) asc
      `)
    ).rows as Array<{
      id: string;
      user_id: string;
      title: string;
      total_views: number;
      visitors: number;
      event_at: string | Date | null;
      timezone: string;
      period_views: number;
      guests: number;
      guests_opened: number;
      new_wishes: number;
      attending: number;
      headcount: number;
      declined: number;
      maybe: number;
    }>;
    const today = Date.now();
    for (const r of rows) {
      const items = out.get(r.user_id) ?? [];
      if (items.length >= REPORT_MAX_EVENTS) continue;
      const at = r.event_at ? new Date(r.event_at) : null;
      items.push({
        eventId: r.id,
        title: r.title,
        eventDate: at?.toISOString() ?? null,
        timezone: r.timezone,
        daysToEvent: at ? Math.ceil((at.getTime() - today) / 86_400_000) : null,
        periodViews: Number(r.period_views),
        totalViews: Number(r.total_views),
        visitors: Number(r.visitors),
        guests: Number(r.guests),
        guestsOpened: Number(r.guests_opened),
        attending: Number(r.attending),
        headcount: Number(r.headcount),
        declined: Number(r.declined),
        maybe: Number(r.maybe),
        newWishes: Number(r.new_wishes),
      });
      out.set(r.user_id, items);
    }
    return out;
  }
}
