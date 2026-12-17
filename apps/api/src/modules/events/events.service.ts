import { and, asc, desc, eq, eventFunctions, eventMembers, events, guests, inArray, isNotNull, isNull, ne, or, sql, users, type Database } from '@cardai/db';
import {
  applyDesign,
  DEFAULT_TIME_ZONE,
  defaultSiteDoc,
  getSiteDesign,
  eventSettingsSchema,
  getEventType,
  mergeSettings,
  slugify,
  templateSupportsEvent,
  type CreateEventInput,
  applyDesignOps,
  BLANK_TEMPLATE_ID,
  designDocSchema,
  DesignOpError,
  type DesignDoc,
  type DesignOp,
  type SyncDesignConflict,
  type SyncDesignInput,
  type SyncDesignResult,
  type EventDto,
  type EventFunctionInput,
  type UpdateEventInput,
  designPaidUses,
  templatePaidAllowance,
  type LanguageCode,
  type PaidAllowance,
  type PaidSummary,
} from '@cardai/shared';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { customAlphabet } from 'nanoid';
import type { AuthUser } from '../../common/auth.decorators.js';
import { DB } from '../../infra/infra.module.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { ShortLinksService } from '../short-links/short-links.service.js';
import { TemplatesService } from '../templates/templates.service.js';
import { PublicSiteCache } from './public-site-cache.js';

const suffix = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 4);

export type EventRow = typeof events.$inferSelect;
export type FunctionRow = typeof eventFunctions.$inferSelect;

const OUTER_EVENT_ID = sql.raw('"events"."id"');
/**
 * An event's replies. RSVPs are first folded to one row per guest (best answer: yes 3, maybe 2,
 * no 1; people coming: the largest headcount), then counted once for every number the dashboard
 * shows. `coming` is people; yes/maybe/no are guests and public replies.
 */
const REPLY_SUMMARY = sql`(
  select coalesce(sum(pax), 0)::int as coming,
         (count(*) filter (where best = 3))::int as yes,
         (count(*) filter (where best = 2))::int as maybe,
         (count(*) filter (where best = 1))::int as no
  from (
    select max(case rs.status when 'yes' then 3 when 'maybe' then 2 else 1 end) as best,
           max(case when rs.status = 'yes' then rs.headcount end) as pax
    from rsvps rs where rs.event_id = ${OUTER_EVENT_ID}
    group by coalesce(rs.guest_id::text, rs.phone, lower(rs.name))
  ) people
) reply`;

/** What a call needs: read, manage guests, edit the invitation, or owner-only (billing, co-hosts, delete). */
export type Need = 'view' | 'guests' | 'edit' | 'owner';
export type Access = 'owner' | 'editor' | 'guests' | 'viewer';
const RANK: Record<Access, number> = { viewer: 0, guests: 1, editor: 2, owner: 3 };
const NEED_RANK: Record<Need, number> = { view: 0, guests: 1, edit: 2, owner: 3 };

export function accessAllows(access: Access, need: Need): boolean {
  return RANK[access] >= NEED_RANK[need];
}

/** 409 with the current design, so the editor can offer "keep mine" or "use theirs". */
function designConflict(version: number, design: DesignDoc | null) {
  return new ConflictException({ message: "This design was changed on another device.", details: { conflict: true, version, design } satisfies SyncDesignConflict });
}

@Injectable()
export class EventsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly templates: TemplatesService,
    private readonly entitlements: EntitlementsService,
    private readonly links: ShortLinksService,
    private readonly siteCache: PublicSiteCache,
  ) {}

  /**
   * Loads an event the caller may act on with `need` (default: edit). Owners can do everything,
   * co-hosts what their role allows. Admins may only *read* customer invitations here: changes go
   * through AdminGuard routes (DB re-check, scopes), never a bare JWT role claim.
   * 404 instead of 403 when there is no access at all, to avoid leaking ids.
   */
  async getOwned(user: AuthUser, eventId: string, need: Need = 'edit'): Promise<EventRow> {
    return (await this.access(user, eventId, need)).event;
  }

  async access(user: AuthUser, eventId: string, need: Need = 'edit'): Promise<{ event: EventRow; access: Access }> {
    const [row] = await this.db.select().from(events).where(eq(events.id, eventId));
    return { access: await this.allowed(user, eventId, row, need), event: row! };
  }

  /** Same rules as `getOwned` for calls that don't need the event: skips loading its design and website. */
  async assertAccess(user: AuthUser, eventId: string, need: Need = 'edit'): Promise<void> {
    const [row] = await this.db.select({ userId: events.userId, deletedAt: events.deletedAt }).from(events).where(eq(events.id, eventId));
    await this.allowed(user, eventId, row, need);
  }

  /** The caller's role on this event, or an error when it doesn't cover `need`. */
  private async allowed(user: AuthUser, eventId: string, row: Pick<EventRow, 'userId' | 'deletedAt'> | undefined, need: Need): Promise<Access> {
    // A deleted invitation is an empty shell kept for accounts: gone for everyone who used it.
    if (!row || row.deletedAt) throw new NotFoundException('Event not found');
    let access: Access | null = row.userId === user.id ? 'owner' : null;
    if (!access) {
      const [m] = await this.db
        .select({ role: eventMembers.role })
        .from(eventMembers)
        .where(and(eq(eventMembers.eventId, eventId), eq(eventMembers.userId, user.id), isNotNull(eventMembers.acceptedAt)));
      if (m) access = m.role as Access;
    }
    if (!access && user.role === 'admin' && need === 'view') access = 'viewer';
    if (!access) throw new NotFoundException('Event not found');
    if (!accessAllows(access, need)) {
      throw new ForbiddenException(need === 'owner' ? 'Only the person who created this invitation can do this.' : 'Your co-host role does not allow this. Ask the host to change it.');
    }
    return access;
  }

  /** Links pending co-host invites to this account once its email is verified. */
  async acceptInvites(user: AuthUser): Promise<number> {
    // One statement (runs on every dashboard load): match pending invites to this account's verified email.
    const res = await this.db
      .update(eventMembers)
      .set({ userId: user.id, acceptedAt: new Date() })
      .where(
        and(
          isNull(eventMembers.userId),
          sql`${eventMembers.email} = (select lower(${users.email}) from ${users} where ${users.id} = ${user.id} and ${users.emailVerifiedAt} is not null)`,
        ),
      );
    return res.rowCount ?? 0;
  }

  async functionsOf(eventId: string): Promise<FunctionRow[]> {
    return this.db.select().from(eventFunctions).where(eq(eventFunctions.eventId, eventId)).orderBy(asc(eventFunctions.sortOrder));
  }

  async create(user: AuthUser, input: CreateEventInput): Promise<EventDto> {
    const template = await this.templates.resolve(input.templateId);
    if (!templateSupportsEvent(template, input.type)) {
      throw new BadRequestException('This template does not support the selected event type');
    }
    // Prefer names; non-Latin names slugify to nothing, so fall back to the title, then the event type.
    const seed =
      [input.content.primaryNames.join(' '), input.title].find((s) => s && !slugify(s).startsWith('invite')) ??
      getEventType(input.type).label;
    const slug = await this.uniqueSlug(seed);
    const settings = eventSettingsSchema.parse(input.settings ?? {});

    const eventId = await this.db.transaction(async (tx) => {
      const [event] = await tx
        .insert(events)
        .values({
          userId: user.id,
          slug,
          type: input.type,
          language: input.language,
          secondaryLanguage: input.secondaryLanguage,
          community: input.community,
          templateId: template.id,
          title: input.title,
          content: input.content,
          settings,
          // Admin-published templates are finished editor layouts: the invitation starts from that design.
          // A blank-canvas design keeps its `blank` id (paid checks judge it on content).
          design: input.design ? { ...input.design, templateId: input.design.templateId === BLANK_TEMPLATE_ID ? BLANK_TEMPLATE_ID : template.id } : template.doc ? structuredClone(template.doc) : null,
          // A video/website design picked in the gallery starts the page in that design. Without
          // one the page stays unsaved and follows the card's design until the host edits it.
          site: getSiteDesign(input.siteDesign)
            ? defaultSiteDoc({ eventType: input.type, community: input.community, primaryNames: input.content.primaryNames, design: input.siteDesign })
            : undefined,
        })
        .returning({ id: events.id });
      await tx.insert(eventFunctions).values(input.functions.map((f, i) => toFunctionRow(event!.id, f, i)));
      return event!.id;
    });
    return this.getDto(user, eventId);
  }

  async list(user: AuthUser) {
    await this.acceptInvites(user);
    const shared = this.db
      .select({ id: eventMembers.eventId })
      .from(eventMembers)
      .where(and(eq(eventMembers.userId, user.id), isNotNull(eventMembers.acceptedAt)));
    const rows = await this.db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        type: events.type,
        status: events.status,
        templateId: events.templateId,
        language: events.language,
        viewCount: events.viewCount,
        updatedAt: events.updatedAt,
        // Dashboard summary: first function date, guest list size and replies.
        // The outer id is written out in full: Drizzle renders `${events.id}` unqualified inside a subquery.
        firstStartsAt: sql<Date | null>`(select min(${eventFunctions.startsAt}) from ${eventFunctions} where ${eventFunctions.eventId} = ${OUTER_EVENT_ID})`.mapWith(eventFunctions.startsAt),
        timezone: sql<string>`coalesce(${events.settings} ->> 'timezone', ${DEFAULT_TIME_ZONE})`,
        guestCount: sql<number>`(select count(*)::int from ${guests} where ${guests.eventId} = ${OUTER_EVENT_ID})`,
        // Listed guests who opened their personal link.
        openedCount: sql<number>`(select count(*)::int from ${guests} where ${guests.eventId} = ${OUTER_EVENT_ID} and ${guests.viewCount} > 0)`,
        comingCount: sql<number>`reply.coming`,
        // Guests (and public replies) by their best answer, plus listed guests who haven't replied.
        replies: sql<{ yes: number; maybe: number; no: number; waiting: number }>`json_build_object(
          'yes', reply.yes, 'maybe', reply.maybe, 'no', reply.no,
          'waiting', (select count(*) from guests g where g.event_id = ${OUTER_EVENT_ID} and not exists (select 1 from rsvps r where r.guest_id = g.id))
        )`,
        shared: sql<boolean>`${events.userId} <> ${user.id}`,
        // Deleting a paid invitation gives up what was bought, so the app says so first.
        paid: sql<boolean>`exists (select 1 from entitlements where event_id = ${OUTER_EVENT_ID})`,
        // Family answered the review link (dashboard checklist).
        familyReplies: sql<number>`(select count(*)::int from event_feedback where event_id = ${OUTER_EVENT_ID})`,
      })
      .from(events)
      .crossJoinLateral(REPLY_SUMMARY)
      .where(and(or(eq(events.userId, user.id), inArray(events.id, shared)), ne(events.status, 'archived')))
      .orderBy(desc(events.updatedAt))
      .limit(100);
    return { items: rows };
  }

  async getDto(user: AuthUser, eventId: string): Promise<EventDto> {
    // Functions load alongside the access check (they are only returned if access passes).
    const [{ event, access }, fns] = await Promise.all([this.access(user, eventId, 'view'), this.functionsOf(eventId)]);
    return this.toDto(event, fns, access);
  }

  async update(user: AuthUser, eventId: string, input: UpdateEventInput): Promise<EventDto> {
    const event = await this.getOwned(user, eventId);

    let switchedDesign: DesignDoc | undefined;
    if (input.templateId && input.templateId !== event.templateId) {
      const template = await this.templates.resolve(input.templateId);
      if (!templateSupportsEvent(template, input.type ?? event.type)) {
        throw new BadRequestException('This template does not support the selected event type');
      }
      if (template.doc) switchedDesign = structuredClone(template.doc);
    }
    // A video + website design picked for this invitation (the create flow's "change design"):
    // the saved page keeps its sections and words and takes the new art; no page yet starts one.
    const siteDesign = getSiteDesign(input.siteDesign);
    const site = siteDesign
      ? applyDesign(
          event.site ?? defaultSiteDoc({ eventType: input.type ?? event.type, community: input.community ?? event.community, primaryNames: (input.content ?? event.content).primaryNames }),
          siteDesign.id,
        )
      : undefined;
    if (input.slug && input.slug !== event.slug) {
      await this.entitlements.require(eventId, 'website_premium', 'A custom link is part of the Website plan');
      const [taken] = await this.db.select({ id: events.id }).from(events).where(eq(events.slug, input.slug));
      if (taken) throw new ConflictException('That link is already taken');
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(events)
        .set({
          type: input.type,
          language: input.language,
          secondaryLanguage: input.secondaryLanguage,
          community: input.community,
          templateId: input.templateId,
          title: input.title,
          slug: input.slug,
          content: input.content,
          settings: input.settings ? mergeSettings(event.settings, input.settings) : undefined,
          // A new version too, so an open editor or a device draft of the old design can't overwrite it.
          ...(switchedDesign ? { design: switchedDesign, designVersion: sql`${events.designVersion} + 1` } : {}),
          ...(site ? { site } : {}),
          updatedAt: new Date(),
        })
        .where(eq(events.id, eventId));

      if (input.functions) {
        const keepIds = input.functions.map((f) => f.id).filter((id): id is string => Boolean(id));
        const existing = await tx.select({ id: eventFunctions.id }).from(eventFunctions).where(eq(eventFunctions.eventId, eventId));
        const existingIds = new Set(existing.map((e) => e.id));
        const toDelete = [...existingIds].filter((id) => !keepIds.includes(id));
        if (toDelete.length) await tx.delete(eventFunctions).where(inArray(eventFunctions.id, toDelete));

        // One statement for all functions (was one UPDATE/INSERT each). An id is kept only when it
        // already belongs to this event, so a client can never point at another event's row; the
        // conflict update is also limited to this event's rows.
        const rows = input.functions.map((f, i) => ({ ...toFunctionRow(eventId, f, i), ...(f.id && existingIds.has(f.id) ? { id: f.id } : {}) }));
        if (rows.length) {
          await tx
            .insert(eventFunctions)
            .values(rows)
            .onConflictDoUpdate({
              target: eventFunctions.id,
              set: {
                name: sql`excluded.name`,
                startsAt: sql`excluded.starts_at`,
                endsAt: sql`excluded.ends_at`,
                venueName: sql`excluded.venue_name`,
                venueAddress: sql`excluded.venue_address`,
                mapUrl: sql`excluded.map_url`,
                dressCode: sql`excluded.dress_code`,
                notes: sql`excluded.notes`,
                sortOrder: sql`excluded.sort_order`,
              },
              setWhere: eq(eventFunctions.eventId, eventId),
            });
        }
      }
    });
    await this.siteCache.forget(event.slug);
    // Short links cache the slug they point at.
    if (input.slug && input.slug !== event.slug) await this.links.forgetCodes(await this.links.codesOfEvent(eventId));
    return this.getDto(user, eventId);
  }

  async saveDesign(user: AuthUser, eventId: string, design: DesignDoc | null): Promise<{ updatedAt: string; version: number }> {
    await this.getOwned(user, eventId);
    const [row] = await this.db
      .update(events)
      .set({ design, designVersion: sql`${events.designVersion} + 1`, updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning({ updatedAt: events.updatedAt, version: events.designVersion });
    return { updatedAt: row!.updatedAt.toISOString(), version: row!.version };
  }

  /**
   * The editor's save check: same rules as access(…, 'edit'), but one query that reads only what a
   * save needs (not the website doc and the rest of the row), and the old design only when ops
   * have to be applied to it. Runs every few seconds while someone edits.
   */
  private async designAccess(user: AuthUser, eventId: string, withDesign: boolean): Promise<{ design: DesignDoc | null; designVersion: number }> {
    const [row] = await this.db
      .select({
        userId: events.userId,
        deletedAt: events.deletedAt,
        designVersion: events.designVersion,
        design: withDesign ? events.design : sql<null>`null`,
        role: eventMembers.role,
      })
      .from(events)
      .leftJoin(eventMembers, and(eq(eventMembers.eventId, events.id), eq(eventMembers.userId, user.id), isNotNull(eventMembers.acceptedAt)))
      .where(eq(events.id, eventId))
      .limit(1);
    if (!row || row.deletedAt) throw new NotFoundException('Event not found');
    const access: Access | null = row.userId === user.id ? 'owner' : ((row.role as Access | null) ?? null);
    if (!access) throw new NotFoundException('Event not found');
    if (!accessAllows(access, 'edit')) throw new ForbiddenException('Your co-host role does not allow this. Ask the host to change it.');
    return { design: (row.design as DesignDoc | null) ?? null, designVersion: row.designVersion };
  }

  /**
   * Editor sync: applies a batch of changes (or a whole document) in one conditional UPDATE.
   * Two queries per batch: the access read (which already loads the design) and the write.
   * The write only lands if nobody saved in between (design_version = base), so a phone and a
   * laptop editing the same card can't silently overwrite each other; `force` skips that check
   * when the host chose to keep their copy.
   */
  async syncDesign(user: AuthUser, eventId: string, input: SyncDesignInput): Promise<SyncDesignResult> {
    const row = await this.designAccess(user, eventId, Boolean(input.ops));
    const stale = row.designVersion !== input.base;
    if (stale && !input.force) {
      // A whole-design save didn't read the saved copy; the conflict dialog needs it.
      const current = input.ops ? row.design : (await this.designAccess(user, eventId, true)).design;
      throw designConflict(row.designVersion, current);
    }
    let design: DesignDoc | null;
    if (input.ops) {
      if (!row.design) throw new BadRequestException('Send the whole design first.');
      try {
        design = applyDesignOps(row.design, input.ops as DesignOp[]);
      } catch (e) {
        // Not a conflict (the versions match): the editor answers a 400 by sending the whole design.
        if (e instanceof DesignOpError) throw new BadRequestException('These changes no longer fit the saved design.');
        throw e;
      }
      const parsed = designDocSchema.safeParse(design);
      if (!parsed.success) throw new BadRequestException('These changes would make the design invalid.');
      design = parsed.data;
    } else {
      design = input.design ?? null;
    }
    const [saved] = await this.db
      .update(events)
      .set({ design, designVersion: sql`${events.designVersion} + 1`, updatedAt: new Date() })
      // Never onto an invitation deleted since the access check.
      .where(and(eq(events.id, eventId), isNull(events.deletedAt), input.force ? undefined : eq(events.designVersion, row.designVersion)))
      .returning({ updatedAt: events.updatedAt, version: events.designVersion });
    if (!saved) {
      // Someone saved between our read and our write.
      const [cur] = await this.db.select({ version: events.designVersion, design: events.design }).from(events).where(eq(events.id, eventId));
      throw designConflict(cur?.version ?? 0, cur?.design ?? null);
    }
    return { version: saved.version, updatedAt: saved.updatedAt.toISOString() };
  }

  /**
   * Paid things in an event's saved design, judged on the server: anything beyond what its
   * starting template itself uses (fonts, stickers, effects, pages) counts, and the `pro` tags
   * the client writes are ignored. A blank canvas or an unknown template id has no allowance.
   */
  async designPaidUses(event: EventRow): Promise<PaidSummary> {
    const doc = event.design;
    if (!doc) return designPaidUses(null);
    let allowance: PaidAllowance | null = null;
    if (doc.templateId !== BLANK_TEMPLATE_ID) {
      const template = await this.templates.resolve(doc.templateId).catch(() => null);
      if (template) {
        const fns = await this.functionsOf(event.id);
        // Same helper as the editor's Premium badge, so the two always agree.
        allowance = templatePaidAllowance(template, {
          content: event.content,
          settings: event.settings,
          type: event.type,
          community: event.community,
          language: event.language as LanguageCode,
          functions: fns.map((f) => ({ ...f, startsAt: f.startsAt.toISOString() })),
        });
      }
    }
    return designPaidUses(doc, allowance);
  }

  async setStatus(user: AuthUser, eventId: string, status: 'published' | 'draft'): Promise<EventDto> {
    const owned = await this.getOwned(user, eventId);
    if (status === 'published' && owned.suspendedAt) {
      throw new ForbiddenException('This invitation was taken down by our team. Write to support if you think this is a mistake.');
    }
    await this.db
      .update(events)
      // Counts as an edit: the QR code on cards and PDFs only appears once the website is live.
      .set({ status, publishedAt: status === 'published' ? new Date() : undefined, updatedAt: new Date() })
      .where(eq(events.id, eventId));
    await this.siteCache.forget(owned.slug);
    return this.getDto(user, eventId);
  }

  async duplicate(user: AuthUser, eventId: string): Promise<EventDto> {
    const source = await this.getOwned(user, eventId);
    const dto = await this.toDto(source, await this.functionsOf(eventId));
    const copy = await this.create(user, {
      type: dto.type,
      language: dto.language,
      secondaryLanguage: dto.secondaryLanguage ?? undefined,
      community: dto.community ?? undefined,
      templateId: dto.templateId,
      title: `${dto.title} (copy)`,
      content: dto.content,
      functions: dto.functions.map(({ id: _id, sortOrder: _s, ...f }) => f),
      settings: { ...dto.settings, aiClipAssetId: undefined },
      design: dto.design ?? undefined,
    });
    // Keep the website design too. Function ids are new, so per-function links (venue, dress
    // code) fall back to defaults, and guest-group targeting is kept as is.
    if (source.site) {
      const fnIds = new Set(copy.functions.map((f) => f.id));
      const site = structuredClone(source.site);
      for (const sec of site.sections) {
        if (sec.type === 'venue' && sec.functionId && !fnIds.has(sec.functionId)) sec.functionId = undefined;
        if (sec.type === 'dresscode') for (const d of sec.items) if (d.functionId && !fnIds.has(d.functionId)) d.functionId = undefined;
      }
      await this.db.update(events).set({ site }).where(eq(events.id, copy.id));
    }
    return copy;
  }

  async toDto(event: EventRow, fns: FunctionRow[], access: Access = 'owner'): Promise<EventDto> {
    const ent = await this.entitlements.forEvent(event.id);
    return {
      id: event.id,
      slug: event.slug,
      status: event.status,
      type: event.type as EventDto['type'],
      language: event.language as EventDto['language'],
      secondaryLanguage: (event.secondaryLanguage as EventDto['secondaryLanguage']) ?? null,
      community: (event.community as EventDto['community']) ?? null,
      templateId: event.templateId,
      title: event.title,
      content: event.content,
      settings: event.settings,
      design: event.design ?? null,
      designVersion: event.designVersion,
      functions: fns.map(fromFunctionRow),
      features: [...ent.features],
      credits: ent.credits as Record<string, number>,
      viewCount: event.viewCount,
      access,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    };
  }

  private async uniqueSlug(seed: string): Promise<string> {
    const base = slugify(seed, 32);
    for (let i = 0; i < 5; i++) {
      const candidate = `${base}-${suffix()}`;
      const [taken] = await this.db.select({ id: events.id }).from(events).where(eq(events.slug, candidate));
      if (!taken) return candidate;
    }
    throw new ConflictException('Could not allocate a link, please retry');
  }
}

function toFunctionRow(eventId: string, f: EventFunctionInput, sortOrder: number) {
  return {
    eventId,
    name: f.name,
    startsAt: new Date(f.startsAt),
    endsAt: f.endsAt ? new Date(f.endsAt) : null,
    venueName: f.venueName,
    venueAddress: f.venueAddress ?? null,
    mapUrl: f.mapUrl ?? null,
    dressCode: f.dressCode ?? null,
    notes: f.notes ?? null,
    sortOrder,
  };
}

export function fromFunctionRow(f: FunctionRow) {
  return {
    id: f.id,
    name: f.name,
    startsAt: f.startsAt.toISOString(),
    endsAt: f.endsAt?.toISOString(),
    venueName: f.venueName,
    venueAddress: f.venueAddress ?? undefined,
    mapUrl: f.mapUrl ?? undefined,
    dressCode: f.dressCode ?? undefined,
    notes: f.notes ?? undefined,
    sortOrder: f.sortOrder,
  };
}
