import { analyticsEvents, desc, eq, events, orders, sql, users, type Database } from '@cardai/db';
import { type UserRole } from '@cardai/shared';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import { EXPORT_LIMIT, toCsv } from '../../common/csv.js';
import { disabledKey } from '../../common/guards.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { OffersService } from '../offers/offers.service.js';
import { ACCESS_TTL_SEC, TokenService } from '../auth/token.service.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { AuditService } from '../audit/audit.service.js';

const PAGE = 25;
const TODAY = sql`(now() at time zone 'Asia/Kolkata')::date`;

/** Customer accounts in the admin: find, look into, change, grant a plan, export. */
@Injectable()
export class AdminUsersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly offers: OffersService,
    private readonly tokens: TokenService,
    private readonly entitlements: EntitlementsService,
    private readonly audit: AuditService,
  ) {}

  async listUsers(q: { q?: string; role?: UserRole; status?: 'active' | 'disabled' | 'paying'; sort?: 'new' | 'active' | 'spend' | 'seen'; page: number }) {
    const where = [sql`true`];
    if (q.q) {
      const like = `%${q.q.toLowerCase()}%`;
      where.push(sql`(lower(coalesce(u.name, '')) like ${like} or lower(coalesce(u.email, '')) like ${like} or coalesce(u.phone, '') like ${like})`);
    }
    if (q.role) where.push(sql`u.role = ${q.role}`);
    if (q.status === 'disabled') where.push(sql`u.disabled_at is not null`);
    if (q.status === 'active') where.push(sql`u.disabled_at is null`);
    if (q.status === 'paying') where.push(sql`exists (select 1 from orders o where o.user_id = u.id and o.status = 'paid')`);
    const cond = sql.join(where, sql` and `);
    const order =
      q.sort === 'active'
        ? sql`"activeSeconds30" desc, u.created_at desc`
        : q.sort === 'spend'
          ? sql`"spentPaise" desc, u.created_at desc`
          : q.sort === 'seen'
            ? sql`u.last_seen_at desc nulls last`
            : sql`u.created_at desc`;
    const [rows, total] = await Promise.all([
      this.db.execute(sql`
        select * from (
          select u.id, u.name, u.email, u.phone, u.role, u.avatar_url as "avatarUrl", u.created_at, u.created_at as "createdAt",
                 u.last_seen_at, u.last_seen_at as "lastSeenAt", u.disabled_at as "disabledAt",
                 (u.google_sub is not null) as "google", (u.admin_note is not null) as "hasNote",
                 (select count(*)::int from events e where e.user_id = u.id) as "events",
                 (select count(*)::int from orders o where o.user_id = u.id and o.status = 'paid') as "orders",
                 (select coalesce(sum(amount_paise), 0)::int from orders o where o.user_id = u.id and o.status = 'paid') as "spentPaise",
                 (select coalesce(sum(active_seconds), 0)::int from activity_daily a where a.user_id = u.id and a.day > ${TODAY} - 30) as "activeSeconds30"
          from users u where ${cond}
        ) u
        order by ${order} limit ${PAGE} offset ${(q.page - 1) * PAGE}`),
      this.db.execute(sql`select count(*)::int as n from users u where ${cond}`),
    ]);
    const items = (rows.rows as Array<Record<string, unknown>>).map(({ created_at: _c, last_seen_at: _l, ...r }) => r);
    return { items, total: (total.rows[0] as { n: number }).n, pageSize: PAGE };
  }

  async userDetail(id: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    if (!user) throw new NotFoundException('User not found');
    const [evs, ords, activity, time, daily] = await Promise.all([
      this.db
        .select({
          id: events.id,
          title: events.title,
          type: events.type,
          templateId: events.templateId,
          status: events.status,
          slug: events.slug,
          viewCount: events.viewCount,
          suspendedAt: events.suspendedAt,
          createdAt: events.createdAt,
        })
        .from(events)
        .where(eq(events.userId, id))
        .orderBy(desc(events.createdAt))
        .limit(50),
      this.db.select().from(orders).where(eq(orders.userId, id)).orderBy(desc(orders.createdAt)).limit(50),
      this.db
        .select({ name: analyticsEvents.name, path: analyticsEvents.path, templateId: analyticsEvents.templateId, device: analyticsEvents.device, props: analyticsEvents.props, createdAt: analyticsEvents.createdAt })
        .from(analyticsEvents)
        .where(eq(analyticsEvents.userId, id))
        .orderBy(desc(analyticsEvents.createdAt))
        .limit(60),
      this.db.execute(sql`
        select
          coalesce(sum(active_seconds) filter (where day = ${TODAY}), 0)::int as "today",
          coalesce(sum(active_seconds) filter (where day > ${TODAY} - 7), 0)::int as "week",
          coalesce(sum(active_seconds) filter (where day > ${TODAY} - 30), 0)::int as "month",
          coalesce(sum(active_seconds) filter (where day > ${TODAY} - 365), 0)::int as "year",
          coalesce(sum(active_seconds), 0)::int as "allTime",
          count(distinct day)::int as "activeDays",
          (count(distinct day) filter (where day > ${TODAY} - 30))::int as "activeDays30",
          coalesce(sum(page_views), 0)::int as "pageViews"
        from activity_daily where user_id = ${id}`),
      this.db.execute(sql`
        select to_char(day, 'YYYY-MM-DD') as day, sum(active_seconds)::int as seconds
        from activity_daily where user_id = ${id} and day > ${TODAY} - 30
        group by day order by day`),
    ]);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        google: !!user.googleSub,
        marketingEmails: user.marketingEmails,
        productEmails: user.productEmails,
        whatsappOffers: user.whatsappOffers,
        whatsappUpdates: user.whatsappUpdates,
        locale: user.locale,
        note: user.adminNote,
        createdAt: user.createdAt,
        lastSeenAt: user.lastSeenAt,
        disabledAt: user.disabledAt,
      },
      events: evs,
      orders: ords,
      activity,
      time: time.rows[0] as Record<string, number>,
      daily: daily.rows as Array<{ day: string; seconds: number }>,
      spentPaise: ords.filter((o) => o.status === 'paid').reduce((s, o) => s + o.amountPaise, 0),
    };
  }

  async updateUser(admin: AuthUser, id: string, input: { role?: UserRole; disabled?: boolean; note?: string | null }) {
    if (id === admin.id && (input.disabled || (input.role && input.role !== 'admin'))) {
      throw new BadRequestException('You cannot disable or demote your own account.');
    }
    const patch: Partial<typeof users.$inferInsert> = {};
    if (input.role) patch.role = input.role;
    if (input.disabled !== undefined) patch.disabledAt = input.disabled ? new Date() : null;
    if (input.note !== undefined) patch.adminNote = input.note || null;
    if (!Object.keys(patch).length) return this.userDetail(id);
    const [row] = await this.db.update(users).set(patch).where(eq(users.id, id)).returning({ id: users.id });
    if (!row) throw new NotFoundException('User not found');
    const accessChanged = input.disabled !== undefined || input.role !== undefined;
    // Role is baked into access tokens: force a fresh sign-in so the change applies right away.
    if (accessChanged && (input.disabled || input.role)) await this.tokens.revokeAll(id);
    // Access tokens live up to an hour; this marker blocks them right away (refresh is already revoked).
    if (input.disabled) await this.redis.set(disabledKey(id), '1', 'EX', ACCESS_TTL_SEC + 60);
    if (input.disabled === false) await this.redis.del(disabledKey(id));
    if (accessChanged) this.audit.log(admin, input.disabled !== undefined ? (input.disabled ? 'user.disable' : 'user.enable') : 'user.role', id, { role: input.role, disabled: input.disabled });
    if (input.note !== undefined) this.audit.log(admin, 'user.note', id);
    return this.userDetail(id);
  }

  /**
   * Gives a product to one of the user's invitations for free (support, goodwill, partners). No
   * order or revenue is recorded; the admin log keeps who granted what and why.
   */
  async grant(admin: AuthUser, userId: string, input: { eventId: string; productCode: string; reason: string }) {
    const [ev] = await this.db.select({ userId: events.userId, title: events.title }).from(events).where(eq(events.id, input.eventId));
    if (!ev || ev.userId !== userId) throw new NotFoundException('That invitation does not belong to this user.');
    const plan = await this.offers.planDef(input.productCode);
    await this.db.transaction((tx) => this.entitlements.grantProduct(tx, input.eventId, plan, null));
    this.audit.log(admin, 'user.grant', userId, { name: ev.title, eventId: input.eventId, productCode: input.productCode, product: plan.name, reason: input.reason });
    return this.userDetail(userId);
  }

  async exportUsers(admin: AuthUser) {
    const rows = await this.db.execute(sql`
      select u.id, u.name, u.email, u.phone, u.role, u.created_at, u.last_seen_at, u.disabled_at, u.marketing_emails,
             (select count(*) from events e where e.user_id = u.id) as invitations,
             (select count(*) from orders o where o.user_id = u.id and o.status = 'paid') as paid_orders,
             (select coalesce(sum(amount_paise), 0) / 100.0 from orders o where o.user_id = u.id and o.status = 'paid') as spent_inr,
             (select round(coalesce(sum(active_seconds), 0) / 60.0) from activity_daily a where a.user_id = u.id) as active_minutes
      from users u order by u.created_at desc limit ${EXPORT_LIMIT}`);
    this.audit.log(admin, 'export.users', undefined, { rows: rows.rows.length });
    return toCsv(rows.rows as Array<Record<string, unknown>>, [
      'id',
      'name',
      'email',
      'phone',
      'role',
      'created_at',
      'last_seen_at',
      'disabled_at',
      'marketing_emails',
      'invitations',
      'paid_orders',
      'spent_inr',
      'active_minutes',
    ]);
  }
}
