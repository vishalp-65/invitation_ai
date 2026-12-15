import { announcements, coupons, customPlans, desc, eq, inArray, orders, productOverrides, sales, sql, type Database } from '@cardai/db';
import { CUSTOM_PLAN_PREFIX, PRODUCT_CODES, PRODUCTS, type customPlanInputSchema, type announcementInputSchema, type couponBulkSchema, type couponInputSchema, type saleInputSchema, type ProductCode, type ProductOverride } from '@cardai/shared';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth.decorators.js';
import { isUniqueViolation } from '../../common/db.js';
import { DB } from '../../infra/infra.module.js';
import { OffersService } from '../offers/offers.service.js';
import { AuditService } from '../audit/audit.service.js';

type CouponData = z.output<typeof couponInputSchema>;
type BulkCouponData = z.output<typeof couponBulkSchema>;
type SaleData = z.output<typeof saleInputSchema>;
type AnnouncementData = z.output<typeof announcementInputSchema>;
type CustomPlanData = z.output<typeof customPlanInputSchema>;

/** What customers pay: coupons, sales, banners and plans. */
@Injectable()
export class AdminOffersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly offers: OffersService,
    private readonly audit: AuditService,
  ) {}

  /** Coupons with what they actually did: paid redemptions, revenue brought in, discount given. */
  async listCoupons() {
    const [list, stats] = await Promise.all([
      this.db.select().from(coupons).orderBy(desc(coupons.createdAt)).limit(2000),
      this.db.execute(sql`
        select coupon_code as code, count(*)::int as redemptions, count(distinct user_id)::int as customers,
               coalesce(sum(amount_paise), 0)::int as "revenuePaise", coalesce(sum(discount_paise), 0)::int as "discountPaise",
               max(paid_at) as "lastUsedAt"
        from orders where status = 'paid' and coupon_code is not null group by coupon_code`),
    ]);
    const by = new Map((stats.rows as Array<{ code: string }>).map((r) => [r.code, r]));
    const empty = { redemptions: 0, customers: 0, revenuePaise: 0, discountPaise: 0, lastUsedAt: null };
    return list.map((c) => ({ ...c, stats: by.get(c.code) ?? empty }));
  }

  async saveCoupon(admin: AuthUser, input: CouponData, id?: string) {
    const values = { ...input, description: input.description ?? null, maxUses: input.maxUses ?? null } as typeof coupons.$inferInsert;
    try {
      const [row] = id
        ? await this.db.update(coupons).set(values).where(eq(coupons.id, id)).returning()
        : await this.db.insert(coupons).values(values).returning();
      if (!row) throw new NotFoundException('Coupon not found');
      this.audit.log(admin, id ? 'coupon.update' : 'coupon.create', row.code, { kind: row.kind, value: row.value });
      return row;
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('A coupon with this code already exists.');
      }
      throw err;
    }
  }

  /** Many unique codes like DIWALI-7KQ2M9 in one insert; returns the codes for download. */
  async bulkCoupons(admin: AuthUser, input: BulkCouponData) {
    // No 0/O/1/I: codes get read aloud and typed on phones.
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const make = () => `${input.prefix}-${Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join('')}`;
    const codes = new Set<string>();
    while (codes.size < input.count) codes.add(make());
    const rows = await this.db
      .insert(coupons)
      .values(
        [...codes].map((code) => ({
          code,
          description: input.description ?? null,
          kind: input.kind,
          value: input.value,
          productCodes: input.productCodes,
          endsAt: input.endsAt,
          maxUses: input.maxUses,
          perUserLimit: 1,
          active: true,
          firstOrderOnly: input.firstOrderOnly,
          minAmountPaise: input.minAmountPaise,
        })),
      )
      .onConflictDoNothing({ target: coupons.code })
      .returning({ code: coupons.code });
    this.audit.log(admin, 'coupon.bulk', input.prefix, { count: rows.length, kind: input.kind, value: input.value });
    return { codes: rows.map((r) => r.code) };
  }

  /** Pause, activate or delete many coupons at once (e.g. a finished campaign batch). */
  async bulkCouponAction(admin: AuthUser, ids: string[], action: 'pause' | 'activate' | 'delete') {
    const rows =
      action === 'delete'
        ? await this.db.delete(coupons).where(inArray(coupons.id, ids)).returning({ id: coupons.id })
        : await this.db.update(coupons).set({ active: action === 'activate' }).where(inArray(coupons.id, ids)).returning({ id: coupons.id });
    this.audit.log(admin, `coupon.bulk-${action}`, undefined, { count: rows.length });
    return { updated: rows.length };
  }

  async deleteCoupon(admin: AuthUser, id: string) {
    const [row] = await this.db.delete(coupons).where(eq(coupons.id, id)).returning({ code: coupons.code });
    if (!row) throw new NotFoundException('Coupon not found');
    this.audit.log(admin, 'coupon.delete', row.code);
  }

  listSales() {
    return this.db.select().from(sales).orderBy(desc(sales.startsAt));
  }

  async saveSale(admin: AuthUser, input: SaleData, id?: string) {
    if (input.endsAt <= input.startsAt) throw new BadRequestException('The sale must end after it starts.');
    const values = input as typeof sales.$inferInsert;
    const [row] = id ? await this.db.update(sales).set(values).where(eq(sales.id, id)).returning() : await this.db.insert(sales).values(values).returning();
    if (!row) throw new NotFoundException('Sale not found');
    this.offers.invalidate();
    this.audit.log(admin, id ? 'sale.update' : 'sale.create', row.id, { name: row.name, percentOff: row.percentOff });
    return row;
  }

  async deleteSale(admin: AuthUser, id: string) {
    await this.db.delete(sales).where(eq(sales.id, id));
    this.offers.invalidate();
    this.audit.log(admin, 'sale.delete', id);
  }

  listAnnouncements() {
    return this.db.select().from(announcements).orderBy(desc(announcements.createdAt));
  }

  async saveAnnouncement(admin: AuthUser, input: AnnouncementData, id?: string) {
    const values = { ...input, ctaLabel: input.ctaLabel ?? null, ctaUrl: input.ctaUrl ?? null } as typeof announcements.$inferInsert;
    const [row] = id
      ? await this.db.update(announcements).set(values).where(eq(announcements.id, id)).returning()
      : await this.db.insert(announcements).values(values).returning();
    if (!row) throw new NotFoundException('Banner not found');
    this.offers.invalidate();
    this.audit.log(admin, id ? 'banner.update' : 'banner.create', row.id, { message: row.message });
    return row;
  }

  async deleteAnnouncement(admin: AuthUser, id: string) {
    await this.db.delete(announcements).where(eq(announcements.id, id));
    this.offers.invalidate();
    this.audit.log(admin, 'banner.delete', id);
  }

  // ---------------- Plans ----------------

  /** Every plan as customers see it now, the admin edits behind it, and how it sells. */
  async prices() {
    const [active, overrides, sold] = await Promise.all([
      this.offers.active(),
      this.db.select().from(productOverrides),
      this.db.execute(sql`
        select product_code as code, count(*)::int as orders, coalesce(sum(amount_paise), 0)::int as "revenuePaise",
               (count(*) filter (where paid_at >= now() - interval '30 days'))::int as "orders30"
        from orders where status = 'paid' group by product_code`),
    ]);
    const ov = new Map(overrides.map((o) => [o.code, o]));
    const st = new Map((sold.rows as Array<{ code: string }>).map((r) => [r.code, r]));
    const none = { orders: 0, revenuePaise: 0, orders30: 0 };
    const custom = Object.values(active.products)
      .filter((p) => p.custom)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((p) => ({ ...p, defaults: null, override: null, stats: st.get(p.code) ?? none }));
    const builtin = PRODUCT_CODES.map((code) => ({
      ...active.products[code],
      defaults: {
        name: PRODUCTS[code].name,
        description: PRODUCTS[code].description,
        pricePaise: PRODUCTS[code].pricePaise,
        mrpPaise: PRODUCTS[code].mrpPaise ?? null,
        highlight: PRODUCTS[code].highlight ?? false,
      },
      override: ov.get(code) ?? null,
      stats: st.get(code) ?? none,
    }));
    return [...builtin, ...custom];
  }

  /** Admin-made plan: any mix of features; code is generated from the name and never changes. */
  async createPlan(admin: AuthUser, input: CustomPlanData) {
    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'plan';
    const code = `${CUSTOM_PLAN_PREFIX}${slug}-${randomBytes(3).toString('hex')}`;
    await this.db.insert(customPlans).values({ code, ...input, createdBy: admin.id });
    this.offers.invalidate();
    this.audit.log(admin, 'plan.create', code, { name: input.name, pricePaise: input.pricePaise, features: input.features });
    return this.prices();
  }

  /** Paid orders keep what they bought (each order stores its plan snapshot). */
  async updatePlan(admin: AuthUser, code: string, input: CustomPlanData) {
    const [row] = await this.db
      .update(customPlans)
      .set({ ...input, updatedAt: new Date() })
      .where(sql`${customPlans.code} = ${code} and ${customPlans.deletedAt} is null`)
      .returning({ code: customPlans.code });
    if (!row) throw new NotFoundException('Plan not found');
    this.offers.invalidate();
    this.audit.log(admin, 'plan.update', code, { name: input.name, pricePaise: input.pricePaise, active: input.active, features: input.features });
    return this.prices();
  }

  /** Never sold = removed for good; sold = hidden everywhere but kept so its orders still resolve. */
  async deletePlan(admin: AuthUser, code: string) {
    const [row] = await this.db.select({ name: customPlans.name }).from(customPlans).where(sql`${customPlans.code} = ${code} and ${customPlans.deletedAt} is null`);
    if (!row) throw new NotFoundException('Plan not found');
    const sold = await this.db.$count(orders, eq(orders.productCode, code));
    if (sold) await this.db.update(customPlans).set({ deletedAt: new Date(), active: false }).where(eq(customPlans.code, code));
    else await this.db.delete(customPlans).where(eq(customPlans.code, code));
    this.offers.invalidate();
    this.audit.log(admin, 'plan.delete', code, { name: row.name, archived: sold > 0 });
    return this.prices();
  }

  async setPrice(admin: AuthUser, code: ProductCode, input: ProductOverride) {
    const def = PRODUCTS[code];
    const price = input.pricePaise ?? def.pricePaise;
    if (input.mrpPaise && input.mrpPaise < price) throw new BadRequestException('MRP should be at least the selling price.');
    // Values equal to the code default are stored as "no override", so later code changes still apply.
    const values = {
      pricePaise: input.pricePaise === def.pricePaise ? null : input.pricePaise,
      mrpPaise: input.mrpPaise === (def.mrpPaise ?? null) ? null : input.mrpPaise,
      name: input.name === def.name ? null : input.name,
      description: input.description === def.description ? null : input.description,
      highlight: input.highlight === (def.highlight ?? false) ? null : input.highlight,
      disabled: input.disabled,
    };
    const untouched = values.pricePaise === null && values.mrpPaise === null && values.name === null && values.description === null && values.highlight === null && !values.disabled;
    if (untouched) await this.db.delete(productOverrides).where(eq(productOverrides.code, code));
    else
      await this.db
        .insert(productOverrides)
        .values({ code, ...values, updatedBy: admin.id })
        .onConflictDoUpdate({ target: productOverrides.code, set: { ...values, updatedBy: admin.id } });
    this.offers.invalidate();
    this.audit.log(admin, 'plan.update', code, { ...values, name: input.name ?? def.name });
    return this.prices();
  }
}
