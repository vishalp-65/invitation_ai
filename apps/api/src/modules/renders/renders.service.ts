import { and, desc, eq, inArray, ne, renders, sql, type Database } from '@cardai/db';
import { OUTPUT_FEATURE, PAID_KEY_LABELS, FREE_IMAGE_FORMATS, FREE_PLAN, FREE_VIDEO_FORMATS, isPreviewRender, QUEUES, VIDEO_FORMATS, type CreateRenderInput, type RenderDto, type RenderJobData } from '@cardai/shared';
import { InjectQueue } from '@nestjs/bullmq';
import { ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { AuthUser } from '../../common/auth.decorators.js';
import { hashJson } from '../../common/crypto.js';
import { TtlCache } from '../../common/ttl-cache.js';
import { DB, STORAGE, type S3Storage } from '../../infra/infra.module.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { EventsService } from '../events/events.service.js';
import { FlagsService } from '../flags/flags.service.js';

type RenderRow = typeof renders.$inferSelect;

@Injectable()
export class RendersService {
  /** Renders being looked up or queued right now, by user + invitation + input. */
  private readonly inflight = new Map<string, Promise<RenderDto>>();
  private readonly typicalSeconds = new TtlCache(5 * 60_000, () => this.loadTypicalSeconds());

  constructor(
    private readonly flags: FlagsService,
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: S3Storage,
    @InjectQueue(QUEUES.render) private readonly queue: Queue<RenderJobData>,
    private readonly events: EventsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /**
   * Enqueues a render, or returns an identical one that already exists.
   * The hash covers everything that changes pixels, so re-clicking "Download" is free.
   */
  async create(user: AuthUser, input: CreateRenderInput, notify?: { whatsapp?: string }): Promise<RenderDto> {
    const event = await this.events.getOwned(user, input.eventId, 'guests');
    const { features } = await this.entitlements.forEvent(event.id);

    // `features` is already loaded: check it in memory instead of another round trip.
    if (input.format === 'print_pdf' && !features.has('print_pdf')) {
      throw new ForbiddenException({ message: 'Print-ready PDF is a paid feature', details: { feature: 'print_pdf' } });
    }
    const isVideo = VIDEO_FORMATS.has(input.format);
    // A design with paid things in it (premium stickers, fonts, effects, a 3rd photo or page) can be
    // previewed for free, but a real file of it has to be bought for this invitation.
    const output = input.format === 'video' ? 'video' : input.format === 'image' || input.format === 'pdf' ? input.format : null;
    if (output && !input.auto && user.role !== 'admin') {
      const need = OUTPUT_FEATURE[output];
      if (!features.has(need)) {
        // Judged on the server against the starting template; the client's tags don't count.
        const paid = await this.events.designPaidUses(event);
        if (paid.paid) {
          throw new ForbiddenException({
            message: `Your design uses ${paid.keys.map((k) => PAID_KEY_LABELS[k].toLowerCase()).join(', ')}. Unlock this ${output === 'video' ? 'video' : 'card'} to download it.`,
            details: { feature: need, paidKeys: paid.keys },
          });
        }
      }
    }
    if (isVideo && user.role !== 'admin') await this.flags.require('video_render', 'Video rendering is paused for a short while. Your card and website still work.');
    // `auto` (made by the app, not asked for) = a low-quality watermarked preview for the app
    // only. It has its own hash, so sharing / downloading always renders the full-quality file.
    const preview = Boolean(input.auto);
    const full = this.inputFor(event, features, input.format);
    const { watermark, inputHash } = preview ? this.inputFor(event, features, input.format, true) : full;

    // Identical requests at the same moment (Create and an editor save, a double tap) share one
    // render instead of both missing the lookup below and queueing two.
    const key = `${user.id}:${event.id}:${inputHash}`;
    const running = this.inflight.get(key);
    if (running) return running;
    const work = this.findOrQueue(user, event, input, notify, { preview, full, watermark, inputHash, isVideo }).finally(() => this.inflight.delete(key));
    this.inflight.set(key, work);
    return work;
  }

  private async findOrQueue(
    user: AuthUser,
    event: { id: string },
    input: CreateRenderInput,
    notify: { whatsapp?: string } | undefined,
    { preview, full, watermark, inputHash, isVideo }: { preview: boolean; full: { watermark: boolean; inputHash: string }; watermark: boolean; inputHash: string; isVideo: boolean },
  ): Promise<RenderDto> {
    const [existing] = await this.db
      .select()
      .from(renders)
      .where(and(eq(renders.eventId, event.id), eq(renders.inputHash, inputHash), inArray(renders.status, ['queued', 'processing', 'completed'])))
      .orderBy(desc(renders.createdAt))
      .limit(1);
    const counts = watermark && !preview && user.role !== 'admin';
    if (existing) {
      // Only renders made before previews existed match here: they were full quality already.
      if (counts && !existing.freeCounted) {
        await this.checkFreeAllowance(user.id, event.id, input.format);
        await this.db.update(renders).set({ freeCounted: true }).where(eq(renders.id, existing.id));
      }
      return this.toDto(existing);
    }
    if (counts) await this.checkFreeAllowance(user.id, event.id, input.format);
    // A preview is pointless once the full file for this exact version exists (or is on its way).
    if (preview) {
      const [made] = await this.db
        .select()
        .from(renders)
        .where(and(eq(renders.eventId, event.id), eq(renders.inputHash, full.inputHash), inArray(renders.status, ['queued', 'processing', 'completed'])))
        .orderBy(desc(renders.createdAt))
        .limit(1);
      if (made) return this.toDto(made);
    }

    const [row] = await this.db
      .insert(renders)
      .values({ eventId: event.id, userId: user.id, format: input.format, watermark, inputHash, notify: notify ?? null, freeCounted: !preview })
      .returning();

    try {
      await this.queue.add(
        input.format,
        { renderId: row!.id },
        {
          jobId: row!.id,
          // Paying customers jump the queue; video is heavier so it yields to quick stills. Previews
          // are cheap but nobody is waiting to send them, so a real download goes first.
          priority: (full.watermark ? 10 : 1) + (isVideo ? 5 : 0) + (preview ? 3 : 0),
        },
      );
    } catch (err) {
      // Left as "queued", this row would answer every later request for the same file and never finish.
      await this.db.update(renders).set({ status: 'failed', error: 'Could not be queued' }).where(eq(renders.id, row!.id));
      throw new ServiceUnavailableException('We could not start making your file. Please try again in a moment.', { cause: err });
    }
    return this.toDto(row!);
  }

  /**
   * Free accounts: FREE_PLAN.images watermarked images, and one video invitation that can be
   * re-made FREE_PLAN.videoRedos times. Re-downloading an identical render never gets here
   * (it is returned above), failed renders don't count, and countdown Status clips are free.
   */
  private async checkFreeAllowance(userId: string, eventId: string, format: CreateRenderInput['format']): Promise<void> {
    const isImage = (FREE_IMAGE_FORMATS as readonly string[]).includes(format);
    const isVideo = (FREE_VIDEO_FORMATS as readonly string[]).includes(format);
    if (!isImage && !isVideo) return;
    const formats = isImage ? [...FREE_IMAGE_FORMATS] : [...FREE_VIDEO_FORMATS];
    const rows = await this.db
      .select({ eventId: renders.eventId, n: sql<number>`count(*)::int` })
      .from(renders)
      .where(and(eq(renders.userId, userId), eq(renders.watermark, true), eq(renders.freeCounted, true), inArray(renders.format, formats), ne(renders.status, 'failed')))
      .groupBy(renders.eventId);
    const total = rows.reduce((t, r) => t + r.n, 0);
    if (isImage) {
      if (total >= FREE_PLAN.images) {
        throw new ForbiddenException({
          message: `The free plan includes ${FREE_PLAN.images} image downloads and you have used them. Upgrade this invitation for unlimited HD images without the watermark.`,
          details: { feature: 'image_hd', limit: 'free_images', used: total, max: FREE_PLAN.images },
        });
      }
      return;
    }
    // Videos: one invitation, plus a few redos of that same invitation after edits.
    const others = rows.filter((r) => r.eventId !== eventId).length;
    const here = rows.find((r) => r.eventId === eventId)?.n ?? 0;
    if (others >= FREE_PLAN.videos || here >= 1 + FREE_PLAN.videoRedos) {
      throw new ForbiddenException({
        message:
          others >= FREE_PLAN.videos
            ? 'The free plan includes one video invitation, already made for another invitation. Upgrade this invitation for an HD video without the watermark.'
            : `You have re-made this free video ${FREE_PLAN.videoRedos} times. Upgrade for unlimited HD videos without the watermark.`,
        details: { feature: 'video_hd', limit: 'free_videos', used: total, max: FREE_PLAN.videos },
      });
    }
  }

  /** What a free account has used, for the meters next to the download buttons. */
  async freeUsage(userId: string): Promise<{ images: { used: number; max: number }; videos: { used: number; max: number; redos: number } }> {
    const rows = await this.db
      .select({ format: renders.format, eventId: renders.eventId })
      .from(renders)
      .where(and(eq(renders.userId, userId), eq(renders.watermark, true), eq(renders.freeCounted, true), inArray(renders.format, [...FREE_IMAGE_FORMATS, ...FREE_VIDEO_FORMATS]), ne(renders.status, 'failed')));
    const images = rows.filter((r) => (FREE_IMAGE_FORMATS as readonly string[]).includes(r.format)).length;
    const videos = rows.filter((r) => (FREE_VIDEO_FORMATS as readonly string[]).includes(r.format));
    return {
      images: { used: images, max: FREE_PLAN.images },
      videos: { used: new Set(videos.map((v) => v.eventId)).size, max: FREE_PLAN.videos, redos: Math.max(0, videos.length - 1) },
    };
  }

  async get(user: AuthUser, id: string): Promise<RenderDto> {
    const [row] = await this.db.select().from(renders).where(eq(renders.id, id));
    if (!row) throw new NotFoundException('Render not found');
    // Co-hosts see each other's files; the event check also covers the admin read-only view.
    if (row.userId !== user.id) await this.events.assertAccess(user, row.eventId, 'view').catch(() => { throw new NotFoundException('Render not found'); });
    return this.toDto(row);
  }

  async getById(id: string): Promise<RenderRow | undefined> {
    const [row] = await this.db.select().from(renders).where(eq(renders.id, id));
    return row;
  }

  /**
   * What a render of `format` would be made from right now: the watermark and the hash of
   * everything that changes pixels. A render whose hash differs is out of date.
   */
  private inputFor(event: { updatedAt: Date; templateId: string | null; site?: unknown }, features: Set<string>, format: RenderRow['format'], preview = false) {
    const isVideo = VIDEO_FORMATS.has(format);
    // Previews are always marked, also on paid invitations.
    const watermark = preview || (isVideo ? !features.has('video_hd') : format === 'print_pdf' ? false : !features.has('image_hd'));
    const inputHash = hashJson({
      v: 1,
      preview: preview || undefined,
      format,
      watermark,
      eventUpdatedAt: event.updatedAt.toISOString(),
      templateId: event.templateId,
      website: features.has('website_premium'),
      // The cinematic video follows the website's design, music and words.
      site: format === 'site_video' || format === 'status_video' ? (event.site ?? null) : undefined,
      // The countdown clip says "N days to go", so a new day means a new clip.
      day: format === 'status_video' ? new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10) : undefined,
    });
    return { watermark, inputHash };
  }

  /** Latest render per format for the event dashboard, each flagged `stale` once the invitation changed. */
  async latestForEvent(user: AuthUser, eventId: string): Promise<{ items: RenderDto[] }> {
    const event = await this.events.getOwned(user, eventId, 'view');
    const [rows, { features }] = await Promise.all([
      this.db.selectDistinctOn([renders.format]).from(renders).where(eq(renders.eventId, eventId)).orderBy(renders.format, desc(renders.createdAt)),
      this.entitlements.forEvent(event.id),
    ]);
    // Newest first, as the dashboard lists them.
    const items = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const busy = items.some((r) => r.status === 'queued' || r.status === 'processing');
    const typical = busy ? await this.typicalSeconds.get() : null;
    return {
      items: items.map((r) => {
        const dto: RenderDto = { ...this.toDto(r), stale: r.inputHash !== this.inputFor(event, features, r.format, isPreviewRender(r)).inputHash };
        const usual = typical?.get(`${r.format}|${isPreviewRender(r) ? 'preview' : 'full'}`);
        if (usual && (r.status === 'queued' || r.status === 'processing')) {
          // Time left = the usual wait (queue + making) minus what has passed; "almost done" past it.
          const left = usual - (Date.now() - r.createdAt.getTime()) / 1000;
          if (left > 5) dto.etaSec = Math.round(left);
        }
        return dto;
      }),
    };
  }

  /**
   * Median seconds from asking to done over the last week, keyed `format|preview` or `format|full`
   * (quick watermarked previews would otherwise drag down the estimate for full renders).
   */
  private async loadTypicalSeconds(): Promise<Map<string, number>> {
    const res = await this.db.execute(sql`
      select format, free_counted, percentile_cont(0.5) within group (order by extract(epoch from completed_at - created_at)) as sec
        from renders
       where status = 'completed' and created_at > now() - interval '7 days' and completed_at is not null
       group by format, free_counted`);
    return new Map(
      (res.rows as Array<{ format: string; free_counted: boolean; sec: number | string }>).map((r) => [
        `${r.format}|${isPreviewRender({ freeCounted: r.free_counted }) ? 'preview' : 'full'}`,
        Number(r.sec),
      ]),
    );
  }

  /** Public cover image for link previews (OG image) — first page of the newest completed image render. */
  async coverUrl(eventId: string): Promise<string | null> {
    // The full-quality image when one was made since the last edit, else the newest one (often the
    // preview: it still beats no link card, and an older full file would show an outdated design).
    const current = sql<boolean>`(${renders.freeCounted} and ${renders.createdAt} >= (select updated_at from events where id = ${eventId}))`;
    const [row] = await this.db
      .select()
      .from(renders)
      .where(and(eq(renders.eventId, eventId), eq(renders.format, 'image'), eq(renders.status, 'completed')))
      .orderBy(desc(current), desc(renders.createdAt))
      .limit(1);
    const first = row?.outputs[0];
    return first ? this.storage.publicUrl(first.key) : null;
  }

  toDto(r: RenderRow): RenderDto {
    return {
      id: r.id,
      eventId: r.eventId,
      format: r.format,
      status: r.status,
      progress: r.progress,
      watermark: r.watermark,
      freeCounted: r.freeCounted,
      preview: isPreviewRender(r),
      outputs: r.outputs.map((o) => ({ url: this.storage.publicUrl(o.key), contentType: o.contentType, bytes: o.bytes })),
      error: r.error,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
