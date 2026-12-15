import { catalogTemplates, eq, events, siteDesignOverrides, templateOverrides, type Database } from '@cardai/db';
import { SITE_DESIGNS, type publishTemplateSchema } from '@cardai/shared';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth.decorators.js';
import { DB } from '../../infra/infra.module.js';
import { TemplatesService } from '../templates/templates.service.js';
import { OffersService } from '../offers/offers.service.js';
import { AdminAnalyticsService } from './admin-analytics.service.js';
import { AuditService } from '../audit/audit.service.js';

type PublishData = z.output<typeof publishTemplateSchema>;

/** What the gallery offers: card templates and website/video designs (hide, feature, publish). */
@Injectable()
export class AdminCatalogService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly templates: TemplatesService,
    private readonly offers: OffersService,
    private readonly stats: AdminAnalyticsService,
    private readonly audit: AuditService,
  ) {}

  async listDesigns() {
    const [overrides, usage] = await Promise.all([this.db.select().from(siteDesignOverrides), this.stats.designStats()]);
    const ov = new Map(overrides.map((o) => [o.designId, o]));
    return SITE_DESIGNS.map((d) => {
      const o = ov.get(d.id);
      return {
        id: d.id,
        name: d.name,
        blurb: d.blurb,
        region: d.region,
        faith: d.faith,
        isNew: d.isNew ?? false,
        palette: d.palette,
        night: d.scene.night,
        opening: d.opening,
        music: d.music,
        hidden: o?.hidden ?? false,
        hideShowcase: o?.hideShowcase ?? false,
        featured: o?.featured ?? false,
        usage: usage[d.id] ?? { events: 0, published: 0, recent: 0, films: 0 },
      };
    });
  }

  async overrideDesigns(admin: AuthUser, ids: string[], input: { hidden?: boolean; hideShowcase?: boolean; featured?: boolean }) {
    const known = new Set<string>(SITE_DESIGNS.map((d) => d.id));
    const bad = ids.find((id) => !known.has(id));
    if (bad) throw new NotFoundException(`Design "${bad}" not found`);
    if (!Object.keys(input).length) return this.listDesigns();
    await this.db
      .insert(siteDesignOverrides)
      .values(ids.map((designId) => ({ designId, updatedBy: admin.id, ...input })))
      .onConflictDoUpdate({ target: siteDesignOverrides.designId, set: { ...input, updatedBy: admin.id, updatedAt: new Date() } });
    this.offers.invalidate();
    const names = new Map(SITE_DESIGNS.map((d) => [d.id as string, d.name]));
    this.audit.logAll(
      admin,
      ids.map((id) => ({ action: 'design.update', target: id, details: { name: names.get(id), ...input } })),
    );
    return this.listDesigns();
  }

  // ---------------- Templates ----------------

  async overrideTemplate(admin: AuthUser, id: string, input: { hidden?: boolean; featured?: boolean; premium?: boolean | null }) {
    await this.templates.resolve(id); // 404 for unknown ids
    await this.db
      .insert(templateOverrides)
      .values({ templateId: id, updatedBy: admin.id, ...input })
      .onConflictDoUpdate({ target: templateOverrides.templateId, set: { ...input, updatedBy: admin.id } });
    this.templates.invalidate();
    this.offers.invalidate();
    this.audit.log(admin, 'template.update', id, input);
    return { ok: true };
  }

  /** Hide / restore / feature many templates at once (one statement). */
  async bulkTemplates(admin: AuthUser, ids: string[], input: { hidden?: boolean; featured?: boolean }) {
    const known = new Set((await this.templates.everything()).map((t) => t.id));
    const valid = [...new Set(ids)].filter((id) => known.has(id));
    if (!valid.length) throw new NotFoundException('None of those templates exist.');
    if (!Object.keys(input).length) return { updated: 0 };
    await this.db
      .insert(templateOverrides)
      .values(valid.map((templateId) => ({ templateId, updatedBy: admin.id, ...input })))
      .onConflictDoUpdate({ target: templateOverrides.templateId, set: { ...input, updatedBy: admin.id } });
    this.templates.invalidate();
    this.offers.invalidate();
    this.audit.log(admin, 'template.bulk', undefined, { count: valid.length, ...input, ids: valid.slice(0, 50) });
    return { updated: valid.length };
  }

  /**
   * "Delete": hides any template from the catalogue (restorable). Admin-published templates that no
   * invitation uses can also be removed for good with `permanent`.
   */
  async deleteTemplate(admin: AuthUser, id: string, permanent: boolean) {
    if (permanent) {
      if (!id.startsWith('adm-')) throw new BadRequestException('Built-in templates can only be hidden, not removed for good.');
      const inUse = await this.db.$count(events, eq(events.templateId, id));
      if (inUse) throw new ConflictException(`${inUse} invitation(s) use this template. Hide it instead.`);
      await this.db.delete(catalogTemplates).where(eq(catalogTemplates.templateKey, id));
      await this.db.delete(templateOverrides).where(eq(templateOverrides.templateId, id));
      this.templates.invalidate();
      this.offers.invalidate();
      this.audit.log(admin, 'template.delete', id);
      return { ok: true };
    }
    return this.overrideTemplate(admin, id, { hidden: true });
  }

  async publishTemplate(admin: AuthUser, input: PublishData) {
    // A design started from another admin template keeps that template's built-in base.
    let baseTemplateId = input.baseTemplateId;
    if (baseTemplateId.startsWith('adm-')) {
      const [parent] = await this.db.select({ base: catalogTemplates.baseTemplateId }).from(catalogTemplates).where(eq(catalogTemplates.templateKey, baseTemplateId));
      if (parent) baseTemplateId = parent.base;
    }
    await this.templates.resolve(baseTemplateId);
    const key = `adm-${randomBytes(4).toString('hex')}`;
    // Photos belong to the invitation it was designed in: keep frames, drop pictures.
    const design = { ...input.design, templateId: key, pages: input.design.pages.map((p) => ({ ...p, elements: p.elements.map((e) => (e.type === 'image' ? { ...e, src: null } : e)) })) };
    const [row] = await this.db
      .insert(catalogTemplates)
      .values({
        templateKey: key,
        name: input.name,
        baseTemplateId,
        eventTypes: input.eventTypes,
        communities: input.communities,
        tags: input.tags.map((t) => t.toLowerCase()),
        premium: input.premium,
        design,
        createdBy: admin.id,
      })
      .returning();
    this.templates.invalidate();
    this.audit.log(admin, 'template.publish', key, { name: input.name });
    return { id: row!.templateKey, name: row!.name };
  }

  async updateCatalogTemplate(admin: AuthUser, key: string, input: { name?: string; eventTypes?: string[]; tags?: string[]; communities?: string[]; premium?: boolean }) {
    const [row] = await this.db.update(catalogTemplates).set(input).where(eq(catalogTemplates.templateKey, key)).returning({ id: catalogTemplates.id });
    if (!row) throw new NotFoundException('Only templates published from the editor can be edited here.');
    this.templates.invalidate();
    this.audit.log(admin, 'template.edit', key, input);
    return { ok: true };
  }
}
