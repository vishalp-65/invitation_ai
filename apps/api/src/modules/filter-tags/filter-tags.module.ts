import { adminAuditLog, asc, eq, filterTags, type Database } from '@cardai/db';
import type { FilterTag, FilterTagDto, TemplateDefinition } from '@cardai/shared';
import { Controller, Delete, Get, Global, Header, Inject, Injectable, Module, NotFoundException, Param, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Public, Roles, type AuthUser } from '../../common/auth.decorators.js';
import { ZBody } from '../../common/zod.js';
import { CacheBus } from '../../infra/cache-bus.js';
import { DB } from '../../infra/infra.module.js';
import { AdminAccessModule, AdminGuard, AdminScopes } from '../admin/admin-access.js';

const CACHE_MS = 60_000;
const slugRe = /^[a-z0-9][a-z0-9-]{0,47}$/;

const tagInput = z.object({
  label: z.string().trim().min(1).max(40),
  labelHi: z.string().trim().max(40).nullish(),
  facet: z.string().trim().min(1).max(30).default('Collection'),
  keywords: z.array(z.string().trim().toLowerCase().min(2).max(40)).max(30).default([]),
  /** Design family ids or template ids. */
  targets: z.array(z.string().trim().min(1).max(80)).max(2000).default([]),
  sortOrder: z.number().int().min(0).max(10_000).default(100),
  active: z.boolean().default(true),
});
type TagInput = z.infer<typeof tagInput>;

/**
 * Admin-managed gallery filter tags. `annotate` puts each tag on the designs it targets
 * (`adminTags`) and merges its label + keywords into `tags`, so search finds them too.
 * Other services subscribe with `onChange` to drop their caches when an admin edits a tag.
 */
@Injectable()
export class FilterTagsService {
  private cache: { at: number; rows: FilterTag[] } | null = null;
  private listeners: Array<() => void> = [];

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly bus: CacheBus,
  ) {
    bus.on('filter-tags', () => this.changedLocal());
  }

  /** Called on this instance when tags change here or on another instance. */
  onChange(fn: () => void) {
    this.listeners.push(fn);
  }

  /** Runs the local handlers here and tells every other API instance. */
  private changed() {
    this.bus.publish('filter-tags');
  }

  private changedLocal() {
    this.cache = null;
    for (const fn of this.listeners) fn();
  }

  /** Active tags (cached briefly). */
  async active(): Promise<FilterTag[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.rows;
    const rows = await this.db.select().from(filterTags).where(eq(filterTags.active, true)).orderBy(asc(filterTags.facet), asc(filterTags.sortOrder));
    const out = rows.map((r) => ({ id: r.id, label: r.label, labelHi: r.labelHi, facet: r.facet, keywords: r.keywords, targets: r.targets, sortOrder: r.sortOrder }));
    this.cache = { at: Date.now(), rows: out };
    return out;
  }

  /** Public list for the gallery: no targets (they are already on each design). */
  async publicList(): Promise<FilterTagDto[]> {
    // Before the table is migrated the gallery simply has no admin filters.
    return (await this.active().catch(() => [] as FilterTag[])).map(({ targets: _t, ...rest }) => rest);
  }

  /** Adds `adminTags` (and searchable words) to the designs each active tag targets. */
  async annotate<T extends TemplateDefinition>(items: T[]): Promise<T[]> {
    const tags = await this.active().catch(() => [] as FilterTag[]); // the table may not be migrated yet
    if (!tags.length) return items;
    const byTarget = new Map<string, FilterTag[]>();
    for (const t of tags) for (const target of t.targets) byTarget.set(target, [...(byTarget.get(target) ?? []), t]);
    return items.map((item) => {
      const hits = [...(byTarget.get(item.id) ?? []), ...(item.family ? (byTarget.get(item.family.id) ?? []) : []), ...(item.design && item.design !== item.family?.id ? (byTarget.get(item.design) ?? []) : [])];
      if (!hits.length) return item;
      const unique = [...new Map(hits.map((h) => [h.id, h])).values()];
      return {
        ...item,
        adminTags: unique.map((h) => h.id),
        tags: [...new Set([...item.tags, ...unique.flatMap((h) => [h.label.toLowerCase(), ...h.keywords])])],
      };
    });
  }

  async all() {
    return this.db.select().from(filterTags).orderBy(asc(filterTags.facet), asc(filterTags.sortOrder), asc(filterTags.label));
  }

  async save(admin: AuthUser, id: string, input: TagInput) {
    if (!slugRe.test(id)) throw new NotFoundException('Tag ids are lowercase letters, digits and dashes.');
    const values = { ...input, labelHi: input.labelHi || null, keywords: [...new Set(input.keywords)], targets: [...new Set(input.targets)], updatedBy: admin.id };
    await this.db.insert(filterTags).values({ id, ...values }).onConflictDoUpdate({ target: filterTags.id, set: values });
    this.audit(admin, 'filter-tag.save', id, { label: input.label, facet: input.facet, targets: input.targets.length });
    this.changed();
    return { ok: true };
  }

  async remove(admin: AuthUser, id: string) {
    const gone = await this.db.delete(filterTags).where(eq(filterTags.id, id)).returning({ id: filterTags.id });
    if (!gone.length) throw new NotFoundException('No such tag.');
    this.audit(admin, 'filter-tag.delete', id);
    this.changed();
    return { ok: true };
  }

  private audit(admin: AuthUser, action: string, target: string, details?: Record<string, unknown>) {
    void this.db
      .insert(adminAuditLog)
      .values({ adminId: admin.id, action, target, details })
      .catch(() => undefined);
  }
}

@Public()
@Controller('filter-tags')
export class FilterTagsController {
  constructor(private readonly tags: FilterTagsService) {}

  /** Facets the gallery builds from (admin headings + options). */
  @Get()
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=600')
  async list() {
    return { items: await this.tags.publicList() };
  }
}

@Roles('admin')
@UseGuards(AdminGuard)
@Controller('admin/filter-tags')
export class AdminFilterTagsController {
  constructor(private readonly tags: FilterTagsService) {}

  @Get()
  async list() {
    return { items: await this.tags.all() };
  }

  @Put(':id')
  @AdminScopes('content')
  save(@CurrentUser() me: AuthUser, @Param('id') id: string, @ZBody(tagInput) body: TagInput) {
    return this.tags.save(me, id, body);
  }

  @Delete(':id')
  @AdminScopes('content')
  remove(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    return this.tags.remove(me, id);
  }
}

/** Global so the templates service can annotate designs without importing this module. */
@Global()
@Module({
  imports: [AdminAccessModule],
  controllers: [FilterTagsController, AdminFilterTagsController],
  providers: [FilterTagsService],
  exports: [FilterTagsService],
})
export class FilterTagsModule {}
