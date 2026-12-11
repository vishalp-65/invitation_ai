import { catalogTemplates, count, eq, events, marketplaceTemplates, templateOverrides, users, type Database } from '@cardai/db';
import {
  ALL_BUILTIN_TEMPLATES,
  BUILTIN_TEMPLATES,
  compactTemplates,
  searchTemplates,
  type Community,
  type EventTypeId,
  type LayoutId,
  type TemplateDefinition,
} from '@cardai/shared';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { CacheBus } from '../../infra/cache-bus.js';
import { DB } from '../../infra/infra.module.js';
import { FilterTagsService } from '../filter-tags/filter-tags.module.js';

export interface TemplateFilter {
  eventType?: string;
  community?: string;
  q?: string;
  premium?: boolean;
  styles?: string[];
  colors?: string[];
}

const CACHE_MS = 60_000;
/** Distinct list queries kept per cache generation (occasion × filters); oldest dropped first. */
const MAX_LISTS = 128;

export type AdminTemplate = TemplateDefinition & { hidden: boolean };

/** A list response serialised once per cache generation, with its validator for 304s. */
export interface ListBody {
  body: string;
  etag: string;
}

interface Snapshot {
  at: number;
  items: AdminTemplate[];
  /** Customer-visible, featured first. */
  visible: TemplateDefinition[];
  byId: Map<string, AdminTemplate>;
  lists: Map<string, ListBody>;
}

const BUILTIN_BY_ID = new Map(ALL_BUILTIN_TEMPLATES.map((t) => [t.id, t]));

/**
 * Built-in templates (code) + admin-published catalogue templates + approved marketplace templates
 * (DB), with admin overrides (hide / feature / premium) applied. Cached briefly in memory; list
 * responses are serialised once per cache generation, so a gallery hit costs a map lookup.
 */
@Injectable()
export class TemplatesService {
  private cache: Snapshot | null = null;
  /** The rebuild in flight, so a burst of requests after expiry runs the queries once. */
  private loading: Promise<Snapshot> | null = null;
  private generation = 0;

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly filterTags: FilterTagsService,
    private readonly bus: CacheBus,
  ) {
    // An admin editing a filter tag changes which designs carry it. Filter-tag changes already
    // reach every instance, so this drops only the local copy.
    this.filterTags.onChange(() => this.clearLocal());
    bus.on('templates', () => this.clearLocal());
  }

  /** What customers can see: hidden templates are left out. Featured ones come first. */
  async all(): Promise<TemplateDefinition[]> {
    return (await this.snapshot()).visible;
  }

  /** Every template including hidden ones (admin console). */
  async everything(): Promise<AdminTemplate[]> {
    return (await this.snapshot()).items;
  }

  private async snapshot(): Promise<Snapshot> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache;
    if (this.loading) return this.loading;
    const gen = this.generation;
    const run = this.load()
      .then((items) => {
        const visible = items.filter((t) => !t.hidden);
        const snap: Snapshot = {
          at: Date.now(),
          items,
          visible: [...visible.filter((t) => t.featured), ...visible.filter((t) => !t.featured)],
          byId: new Map(items.map((t) => [t.id, t])),
          lists: new Map(),
        };
        // An invalidate() during the load means this data may already be stale: serve it to the
        // requests waiting on it, but don't keep it.
        if (gen === this.generation) this.cache = snap;
        return snap;
      })
      .finally(() => {
        if (this.loading === run) this.loading = null;
      });
    this.loading = run;
    return run;
  }

  private async load(): Promise<AdminTemplate[]> {
    const [overrides, published, usage] = await Promise.all([
      this.db.select().from(templateOverrides),
      this.db.select().from(catalogTemplates).where(eq(catalogTemplates.status, 'published')),
      this.db.select({ id: events.templateId, n: count() }).from(events).groupBy(events.templateId),
    ]);
    const uses = new Map(usage.map((u) => [u.id, Number(u.n)]));
    const byBase = new Map(ALL_BUILTIN_TEMPLATES.map((t) => [t.id, t]));
    const catalog: TemplateDefinition[] = published.flatMap((c) => {
      const base = byBase.get(c.baseTemplateId) ?? BUILTIN_TEMPLATES[0]!;
      return [
        {
          id: c.templateKey,
          name: c.name,
          // Layout + theme of the template it was designed from power the video and website.
          layout: base.layout,
          theme: base.theme,
          design: base.design,
          category: base.category,
          styles: base.styles,
          eventTypes: c.eventTypes as EventTypeId[],
          communities: c.communities as Community[],
          tags: c.tags,
          premium: c.premium,
          source: 'catalog' as const,
          doc: { ...c.design, templateId: c.templateKey },
        },
      ];
    });
    const rows = await this.db
      .select({ t: marketplaceTemplates, designerName: users.name })
      .from(marketplaceTemplates)
      .innerJoin(users, eq(users.id, marketplaceTemplates.designerId))
      .where(eq(marketplaceTemplates.status, 'approved'));

    const marketplace: TemplateDefinition[] = rows.map(({ t, designerName }) => ({
      id: t.templateKey,
      name: t.name,
      layout: t.layout as LayoutId,
      theme: t.theme,
      eventTypes: t.eventTypes as EventTypeId[],
      communities: t.communities as Community[],
      tags: t.tags,
      premium: true,
      source: 'marketplace',
      designer: { id: t.designerId, name: designerName ?? 'Designer' },
    }));
    const ov = new Map(overrides.map((o) => [o.templateId, o]));
    // Retired built-ins stay listed for admins (hidden by default) so saved invitations resolve
    // and an admin can bring one back by un-hiding it.
    const merged: AdminTemplate[] = [...catalog, ...ALL_BUILTIN_TEMPLATES, ...marketplace].map((t) => {
      const o = ov.get(t.id);
      return { ...t, premium: o?.premium ?? t.premium, featured: o?.featured ?? false, hidden: o?.hidden ?? Boolean(t.retired), uses: uses.get(t.id) ?? 0 };
    });
    // Admin filter tags: `adminTags` plus their labels/keywords merged into `tags` for search.
    return this.filterTags.annotate(merged);
  }

  /** Drops this cache here and on every other API instance. */
  invalidate() {
    this.bus.publish('templates');
  }

  private clearLocal() {
    this.cache = null;
    this.loading = null;
    this.generation++;
  }

  async list(filter: TemplateFilter): Promise<TemplateDefinition[]> {
    return this.filter((await this.snapshot()).visible, filter);
  }

  private filter(visible: TemplateDefinition[], filter: TemplateFilter): TemplateDefinition[] {
    const narrowed = filter.eventType || filter.community || filter.q?.trim() || filter.premium !== undefined || filter.styles?.length || filter.colors?.length;
    // Free text understands Hindi/Hinglish (shaadi, mehndi, griha pravesh) and ranks the best matches first.
    return narrowed ? searchTemplates(visible, filter).map((h) => h.template) : visible;
  }

  /**
   * The JSON body of `GET /templates` for this query, built once per cache generation. `compact`
   * sends built-ins as references (the web bundle has their full definitions).
   */
  async listBody(filter: TemplateFilter, compact: boolean): Promise<ListBody> {
    const snap = await this.snapshot();
    const key = JSON.stringify([compact, filter.eventType, filter.community, filter.q?.trim().toLowerCase(), filter.premium, filter.styles, filter.colors]);
    const hit = snap.lists.get(key);
    if (hit) return hit;
    const items = this.filter(snap.visible, filter);
    const body = JSON.stringify({ items: compact ? compactTemplates(items, (id) => BUILTIN_BY_ID.get(id)) : items });
    const out: ListBody = { body, etag: `W/"${createHash('sha1').update(body).digest('base64url').slice(0, 22)}"` };
    if (snap.lists.size >= MAX_LISTS) snap.lists.delete(snap.lists.keys().next().value!);
    snap.lists.set(key, out);
    return out;
  }

  /** Hidden templates still resolve, so invitations already made with them keep working. */
  async resolve(id: string): Promise<TemplateDefinition> {
    const found = (await this.snapshot()).byId.get(id);
    if (!found) throw new NotFoundException(`Template "${id}" not found`);
    return found;
  }
}
