import { and, announcements, asc, coupons, customPlans, desc, eq, gte, isNull, lte, or, orders, productOverrides, sales, siteDesignOverrides, siteMedia, sql, templateOverrides, type Database } from '@cardai/db';
import {
  builtinPlanDef,
  couponDiscount,
  priceProducts,
  type CustomPlan,
  type Feature,
  type PlanDef,
  type PlanPlacement,
  type ActiveOffersDto,
  type AnnouncementDto,
  type CouponQuoteDto,
  type PricedProduct,
  type SaleDto,
} from '@cardai/shared';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { DbExecutor } from '../../common/db.js';
import { CacheBus } from '../../infra/cache-bus.js';
import { DB, STORAGE, type S3Storage } from '../../infra/infra.module.js';
import { FlagsService } from '../flags/flags.service.js';

const CACHE_MS = 30_000;
/** How long an unpaid checkout keeps its coupon use (Razorpay Checkout sessions are short). */
export const COUPON_HOLD_SEC = 30 * 60;

type SaleRow = typeof sales.$inferSelect;
type CustomPlanRow = typeof customPlans.$inferSelect;

export function customPlanOf(r: CustomPlanRow): CustomPlan {
  return {
    code: r.code,
    name: r.name,
    description: r.description,
    pricePaise: r.pricePaise,
    mrpPaise: r.mrpPaise,
    features: r.features as Feature[],
    credits: r.credits as CustomPlan['credits'],
    placement: r.placement as PlanPlacement,
    highlight: r.highlight,
    active: r.active,
    sortOrder: r.sortOrder,
  };
}

function saleDto(s: SaleRow): SaleDto {
  return {
    id: s.id,
    name: s.name,
    percentOff: s.percentOff,
    productCodes: s.productCodes,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
  };
}

/** Live prices (admin overrides + running sale), coupons and announcement banners. */
@Injectable()
export class OffersService {
  private cache: { at: number; value: ActiveOffersDto } | null = null;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: S3Storage,
    private readonly flags: FlagsService,
    private readonly bus: CacheBus,
  ) {
    bus.on('offers', () => (this.cache = null));
  }

  /** Drops this cache here and on every other API instance. */
  invalidate() {
    this.bus.publish('offers');
  }

  async active(): Promise<ActiveOffersDto> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.value;
    const now = new Date();
    const [overrides, custom, running, banners, hiddenTemplates, designOv, media, flags] = await Promise.all([
      this.db.select().from(productOverrides),
      this.db.select().from(customPlans).where(isNull(customPlans.deletedAt)).orderBy(asc(customPlans.sortOrder), asc(customPlans.createdAt)),
      this.db
        .select()
        .from(sales)
        .where(and(eq(sales.active, true), lte(sales.startsAt, now), gte(sales.endsAt, now)))
        .orderBy(desc(sales.percentOff))
        .limit(1),
      this.db
        .select()
        .from(announcements)
        .where(
          and(
            eq(announcements.active, true),
            or(isNull(announcements.startsAt), lte(announcements.startsAt, now)),
            or(isNull(announcements.endsAt), gte(announcements.endsAt, now)),
          ),
        )
        .orderBy(desc(announcements.createdAt))
        .limit(3),
      this.db.select({ id: templateOverrides.templateId }).from(templateOverrides).where(eq(templateOverrides.hidden, true)),
      this.db.select().from(siteDesignOverrides),
      this.db.select({ slot: siteMedia.slot, key: siteMedia.storageKey }).from(siteMedia),
      this.flags.publicFlags(),
    ]);
    const sale = running[0] ? saleDto(running[0]) : null;
    const value: ActiveOffersDto = {
      products: priceProducts(Object.fromEntries(overrides.map((o) => [o.code, o])), sale, custom.map(customPlanOf)),
      sale,
      announcements: banners.map(
        (b): AnnouncementDto => ({
          id: b.id,
          message: b.message,
          ctaLabel: b.ctaLabel,
          ctaUrl: b.ctaUrl,
          tone: b.tone as AnnouncementDto['tone'],
          audience: b.audience as AnnouncementDto['audience'],
        }),
      ),
      designs: {
        hiddenTemplates: hiddenTemplates.map((t) => t.id),
        hiddenDesigns: designOv.filter((d) => d.hidden).map((d) => d.designId),
        hiddenShowcase: designOv.filter((d) => d.hideShowcase).map((d) => d.designId),
        featuredDesigns: designOv.filter((d) => d.featured).map((d) => d.designId),
      },
      media: Object.fromEntries(media.map((m) => [m.slot, this.storage.publicUrl(m.key)])),
      flags,
    };
    this.cache = { at: Date.now(), value };
    return value;
  }

  /** Live price of a plan; unknown or deleted codes are a friendly 400. */
  async product(code: string): Promise<PricedProduct> {
    const p = (await this.active()).products[code];
    if (!p) throw new BadRequestException('This plan is not available any more.');
    return p;
  }

  /**
   * What a plan unlocks, for grants: built-in from code, admin-made from the DB (deleted ones too,
   * so an order paid just before a delete is still fulfilled).
   */
  async planDef(code: string, tx: DbExecutor = this.db): Promise<PlanDef> {
    const builtin = builtinPlanDef(code);
    if (builtin) return builtin;
    const [row] = await tx.select().from(customPlans).where(eq(customPlans.code, code));
    if (!row) throw new BadRequestException('Unknown plan.');
    const c = customPlanOf(row);
    return { name: c.name, features: c.features, ...(Object.keys(c.credits).length ? { credits: c.credits } : {}) };
  }

  /** Validates a coupon for this user and product; throws a friendly 400 when it can't be used. */
  async quote(userId: string, rawCode: string, productCode: string): Promise<CouponQuoteDto & { couponId: string }> {
    const code = rawCode.trim().toUpperCase();
    const [c] = await this.db.select().from(coupons).where(eq(coupons.code, code));
    const now = new Date();
    if (!c || !c.active) throw new BadRequestException('This coupon code is not valid.');
    if (c.startsAt && c.startsAt > now) throw new BadRequestException('This coupon is not active yet.');
    if (c.endsAt && c.endsAt < now) throw new BadRequestException('This coupon has expired.');
    const codes = c.productCodes;
    if (codes.length && !codes.includes(productCode)) throw new BadRequestException('This coupon does not apply to this product.');
    // `usedCount` only moves when a payment lands, so checkouts still open hold a use too: otherwise
    // many checkouts started together could all pay with a one-time coupon.
    const held = sql`${orders.status} = 'created' and ${orders.createdAt} > now() - make_interval(secs => ${COUPON_HOLD_SEC})`;
    const [heldAll, mine] = await Promise.all([
      c.maxUses != null ? this.db.$count(orders, and(eq(orders.couponCode, code), held)) : 0,
      this.db.$count(orders, and(eq(orders.userId, userId), eq(orders.couponCode, code), or(eq(orders.status, 'paid'), held))),
    ]);
    if (c.maxUses != null && c.usedCount + heldAll >= c.maxUses) throw new BadRequestException('This coupon has been fully used.');
    if (mine >= c.perUserLimit) throw new BadRequestException('You have already used this coupon.');

    const price = (await this.product(productCode)).pricePaise;
    if (c.minAmountPaise != null && price < c.minAmountPaise) {
      throw new BadRequestException(`This coupon works on plans of ₹${Math.round(c.minAmountPaise / 100)} or more.`);
    }
    if (c.firstOrderOnly && (await this.db.$count(orders, and(eq(orders.userId, userId), eq(orders.status, 'paid'))))) {
      throw new BadRequestException('This coupon is for your first purchase only.');
    }
    const discountPaise = couponDiscount({ kind: c.kind, value: c.value }, price);
    if (discountPaise <= 0) throw new BadRequestException('This coupon does not lower the price of this product.');
    return { couponId: c.id, code, pricePaise: price, discountPaise, totalPaise: price - discountPaise, description: c.description };
  }

  /** Pass the open transaction so a rolled-back payment never counts as a coupon use. */
  async markUsed(code: string, tx: DbExecutor = this.db) {
    await tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` }).where(eq(coupons.code, code));
  }

  /** A fully refunded order gives its coupon use back. */
  async releaseUse(code: string, tx: DbExecutor = this.db) {
    await tx.update(coupons).set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` }).where(eq(coupons.code, code));
  }

  /**
   * The user's own earlier unpaid checkouts with this coupon stop holding a use when they start a
   * new one (closing the Razorpay window and trying again must keep working).
   */
  async releaseOwnHolds(userId: string, code: string) {
    await this.db
      .update(orders)
      .set({ status: 'failed' })
      .where(and(eq(orders.userId, userId), eq(orders.couponCode, code.trim().toUpperCase()), eq(orders.status, 'created')));
  }
}
