import { eq, events, sql, type Database } from '@cardai/db';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import { EXPORT_LIMIT, toCsv } from '../../common/csv.js';
import { DB } from '../../infra/infra.module.js';
import { PublicSiteCache } from '../events/public-site-cache.js';
import { AuditService } from '../audit/audit.service.js';

const PAGE = 25;
const UUID = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';

/** The admin lists that span every host: invitations (with take-down), orders and the admin log. */
@Injectable()
export class AdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly siteCache: PublicSiteCache,
    private readonly audit: AuditService,
  ) {}

  async listInvitations(q: { q?: string; status?: 'draft' | 'published' | 'archived' | 'suspended'; page: number }) {
    const where = [sql`true`];
    if (q.q) {
      const like = `%${q.q.toLowerCase()}%`;
      where.push(sql`(lower(e.title) like ${like} or lower(e.slug) like ${like} or lower(coalesce(u.email, '')) like ${like} or e.short_code = ${q.q})`);
    }
    if (q.status === 'suspended') where.push(sql`e.suspended_at is not null`);
    else if (q.status) where.push(sql`e.status = ${q.status} and e.suspended_at is null`);
    const cond = sql.join(where, sql` and `);
    const [rows, total, counts] = await Promise.all([
      this.db.execute(sql`
        select e.id, e.title, e.slug, e.type, e.status, e.template_id as "templateId", e.view_count as "viewCount",
               e.created_at as "createdAt", e.published_at as "publishedAt", e.suspended_at as "suspendedAt", e.suspended_reason as "suspendedReason",
               e.site->>'design' as "siteDesign", u.id as "userId", u.name as "userName", u.email as "userEmail",
               (select count(*)::int from guests g where g.event_id = e.id) as guests,
               (select count(*)::int from orders o where o.event_id = e.id and o.status = 'paid') as "paidOrders"
        from events e join users u on u.id = e.user_id
        where ${cond} order by e.created_at desc limit ${PAGE} offset ${(q.page - 1) * PAGE}`),
      this.db.execute(sql`select count(*)::int as n from events e join users u on u.id = e.user_id where ${cond}`),
      this.db.execute(sql`
        select count(*)::int as "all",
               (count(*) filter (where status = 'published' and suspended_at is null))::int as published,
               (count(*) filter (where status = 'draft' and suspended_at is null))::int as draft,
               (count(*) filter (where status = 'archived' and suspended_at is null))::int as archived,
               (count(*) filter (where suspended_at is not null))::int as suspended
        from events`),
    ]);
    return { items: rows.rows, total: (total.rows[0] as { n: number }).n, pageSize: PAGE, counts: counts.rows[0] };
  }

  async moderateInvitation(admin: AuthUser, id: string, input: { suspended: boolean; reason?: string | null }) {
    const [row] = await this.db
      .update(events)
      .set(input.suspended ? { suspendedAt: new Date(), suspendedReason: input.reason ?? null } : { suspendedAt: null, suspendedReason: null })
      .where(eq(events.id, id))
      .returning({ id: events.id, title: events.title, slug: events.slug });
    if (!row) throw new NotFoundException('Invitation not found');
    await this.siteCache.forget(row.slug);
    this.audit.log(admin, input.suspended ? 'invitation.suspend' : 'invitation.restore', id, { name: row.title, slug: row.slug, reason: input.reason ?? undefined });
    return { ok: true };
  }

  // ---------------- Orders & admin log ----------------

  async exportOrders(admin: AuthUser, status?: string) {
    const cond = status ? sql`o.status = ${status}` : sql`true`;
    const rows = await this.db.execute(sql`
      select o.id, o.created_at, o.paid_at, o.status, o.product_code, o.amount_paise / 100.0 as amount_inr,
             o.list_price_paise / 100.0 as list_price_inr, o.discount_paise / 100.0 as discount_inr, o.coupon_code,
             o.provider, o.provider_payment_id, u.email, u.name, e.title as invitation
      from orders o join users u on u.id = o.user_id left join events e on e.id = o.event_id
      where ${cond} order by o.created_at desc limit ${EXPORT_LIMIT}`);
    this.audit.log(admin, 'export.orders', undefined, { rows: rows.rows.length, status });
    return toCsv(rows.rows as Array<Record<string, unknown>>, [
      'id',
      'created_at',
      'paid_at',
      'status',
      'product_code',
      'amount_inr',
      'list_price_inr',
      'discount_inr',
      'coupon_code',
      'provider',
      'provider_payment_id',
      'email',
      'name',
      'invitation',
    ]);
  }

  async listOrders(q: { status?: string; page: number }) {
    const cond = q.status ? sql`o.status = ${q.status}` : sql`true`;
    const [rows, total] = await Promise.all([
      this.db.execute(sql`
        select o.id, o.product_code as "productCode", o.amount_paise as "amountPaise", o.list_price_paise as "listPricePaise",
               o.discount_paise as "discountPaise", o.coupon_code as "couponCode", o.status, o.provider, o.provider_payment_id as "paymentId",
               o.created_at as "createdAt", o.paid_at as "paidAt", o.template_id as "templateId",
               o.refunded_paise as "refundedPaise", o.refund_reason as "refundReason", o.payment_method as "paymentMethod",
               u.id as "userId", u.name as "userName", u.email as "userEmail", e.title as "eventTitle"
        from orders o join users u on u.id = o.user_id left join events e on e.id = o.event_id
        where ${cond} order by o.created_at desc limit ${PAGE} offset ${(q.page - 1) * PAGE}`),
      this.db.execute(sql`select count(*)::int as n, coalesce(sum(amount_paise) filter (where status = 'paid'), 0)::int as paid from orders o where ${cond}`),
    ]);
    const t = total.rows[0] as { n: number; paid: number };
    return { items: rows.rows, total: t.n, paidPaise: t.paid, pageSize: PAGE };
  }

  /** Admin changes, newest first, filterable by action group; `targetLabel` names the user / sale / banner instead of a raw id. */
  async audits(q: { action?: string; page: number } = { page: 1 }) {
    const cond = q.action ? sql`l.action like ${`${q.action}.%`}` : sql`true`;
    // Ids are matched as uuids (a CASE, so codes like "DIWALI20" are never cast): that uses each
    // table's primary key; comparing `id::text` would read the whole table for every line.
    const rows = await this.db.execute(sql`
      with page as (
        select l.*, case when l.target ~ ${UUID} then l.target::uuid end as target_id
        from admin_audit_log l where ${cond}
        order by l.created_at desc limit 100 offset ${(q.page - 1) * 100}
      )
      select l.id, l.action, l.target, l.details, l.created_at as "createdAt", a.name as admin, a.email as "adminEmail",
        coalesce(
          (select coalesce(u.name, u.email) from users u where u.id = l.target_id),
          (select s.name from sales s where s.id = l.target_id),
          (select left(b.message, 40) from announcements b where b.id = l.target_id),
          (select c.name from catalog_templates c where c.template_key = l.target),
          (select p.name from custom_plans p where p.code = l.target),
          (select e.title from events e where e.id = l.target_id),
          l.details->>'name', l.details->>'message', l.target
        ) as "targetLabel"
      from page l left join users a on a.id = l.admin_id
      order by l.created_at desc`);
    return rows.rows;
  }
}
