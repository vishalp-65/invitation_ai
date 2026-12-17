import { randomBytes } from 'node:crypto';
import { and, desc, eq, eventFeedback, eventFunctions, eventReviewLinks, events, inArray, isNull, mediaAssets, sql, type Database } from '@cardai/db';
import {
  reviewFeedbackSchema,
  type ReviewFeedbackDto,
  type ReviewFeedbackInput,
  type ReviewLinkDto,
  type ReviewPageDto,
} from '@cardai/shared';
import { Controller, Delete, Get, HttpCode, HttpException, HttpStatus, Inject, Injectable, Module, NotFoundException, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Public, RateLimit, type AuthUser } from '../../common/auth.decorators.js';
import { bumpCounter } from '../../common/redis.js';
import { UuidParam, ZBody } from '../../common/zod.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, REDIS, STORAGE, type Redis, type S3Storage } from '../../infra/infra.module.js';
import { EventsService } from '../events/events.service.js';
import { MailService } from '../mail/mail.service.js';

/** Feedback rows kept per invitation; older ones drop off the list (the link is for a family, not the public). */
const MAX_FEEDBACK = 200;
/** Across all IPs: one link can't be used to flood an invitation. */
const FEEDBACK_PER_HOUR = 60;
/** A review link stops working this long after the invitation's last function. */
const EXPIRES_AFTER_MS = 7 * 86_400_000;
/** At most one "family replied" email per invitation per hour; the rest show in the app. */
const MAIL_EVERY_SEC = 3600;
const keyRe = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Family review: the host shares one no-login link ("Papa, please check the card") and family
 * either approve or ask for a change. The key in the link is the only secret; the host can reset
 * it (old links stop working) or turn the link off. Nothing here can change the invitation.
 */
@Injectable()
export class ReviewsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(STORAGE) private readonly storage: S3Storage,
    @Inject(ENV) private readonly env: Env,
    private readonly events: EventsService,
    private readonly mail: MailService,
  ) {}

  private url(key: string) {
    return `${this.env.APP_URL.replace(/\/+$/, '')}/review/${key}`;
  }

  async link(user: AuthUser, eventId: string): Promise<ReviewLinkDto> {
    await this.events.assertAccess(user, eventId, 'view');
    const [row] = await this.db.select().from(eventReviewLinks).where(eq(eventReviewLinks.eventId, eventId));
    return { url: row ? this.url(row.key) : null };
  }

  /** Creates the link, or replaces its key when `reset` (the old link stops working). */
  async open(user: AuthUser, eventId: string, reset: boolean): Promise<ReviewLinkDto> {
    await this.events.assertAccess(user, eventId, 'edit');
    const key = randomBytes(18).toString('base64url');
    const [row] = await this.db
      .insert(eventReviewLinks)
      .values({ eventId, key })
      .onConflictDoUpdate({ target: eventReviewLinks.eventId, set: reset ? { key, createdAt: new Date() } : { eventId } })
      .returning();
    return { url: this.url(row!.key) };
  }

  async close(user: AuthUser, eventId: string): Promise<ReviewLinkDto> {
    await this.events.assertAccess(user, eventId, 'edit');
    await this.db.delete(eventReviewLinks).where(eq(eventReviewLinks.eventId, eventId));
    return { url: null };
  }

  async feedbackFor(user: AuthUser, eventId: string): Promise<{ items: ReviewFeedbackDto[] }> {
    await this.events.assertAccess(user, eventId, 'view');
    return { items: await this.feedbackRows(eventId) };
  }

  async removeFeedback(user: AuthUser, eventId: string, id: string): Promise<void> {
    await this.events.assertAccess(user, eventId, 'edit');
    await this.db.delete(eventFeedback).where(and(eq(eventFeedback.eventId, eventId), eq(eventFeedback.id, id)));
  }

  private async feedbackRows(eventId: string): Promise<ReviewFeedbackDto[]> {
    const rows = await this.db.select().from(eventFeedback).where(eq(eventFeedback.eventId, eventId)).orderBy(desc(eventFeedback.createdAt)).limit(MAX_FEEDBACK);
    return rows.map((r) => ({ id: r.id, name: r.name, verdict: r.verdict, message: r.message, createdAt: r.createdAt.toISOString() }));
  }

  private async byKey(key: string) {
    if (!keyRe.test(key)) throw new NotFoundException('This review link is not valid any more.');
    const [row] = await this.db
      .select({
        event: events,
        lastAt: sql<Date | null>`(select max(${eventFunctions.startsAt}) from ${eventFunctions} where ${eventFunctions.eventId} = ${events.id})`.mapWith(eventFunctions.startsAt),
      })
      .from(eventReviewLinks)
      .innerJoin(events, eq(events.id, eventReviewLinks.eventId))
      .where(and(eq(eventReviewLinks.key, key), isNull(events.deletedAt)));
    if (!row) throw new NotFoundException('This review link is not valid any more.');
    // Long after the event nobody needs to review it: the link quietly stops working.
    if (row.lastAt && Date.now() - row.lastAt.getTime() > EXPIRES_AFTER_MS) throw new NotFoundException('This review link is not valid any more.');
    return row.event;
  }

  /** The invitation as the review page shows it: read-only, no money or guest data. */
  async page(key: string): Promise<ReviewPageDto> {
    const event = await this.byKey(key);
    const dto = await this.events.toDto(event, await this.events.functionsOf(event.id), 'viewer');
    const ids = event.settings.photoAssetIds ?? [];
    const photos = ids.length
      ? await this.db.select({ id: mediaAssets.id, key: mediaAssets.storageKey }).from(mediaAssets).where(inArray(mediaAssets.id, ids))
      : [];
    const urlOf = new Map(photos.map((p) => [p.id, this.storage.publicUrl(p.key)]));
    return {
      // Features decide the watermark only; credits are nobody's business here.
      event: { ...dto, credits: {}, viewCount: 0 },
      photos: ids.map((id) => urlOf.get(id)).filter((u): u is string => Boolean(u)),
      siteUrl: event.status === 'published' ? `${this.env.APP_URL.replace(/\/+$/, '')}/i/${event.slug}` : null,
      feedback: await this.feedbackRows(event.id),
    };
  }

  async addFeedback(key: string, input: ReviewFeedbackInput): Promise<ReviewFeedbackDto> {
    const event = await this.byKey(key);
    const n = await bumpCounter(this.redis, `review:fb:${event.id}`, 3600).catch(() => 0);
    if (n > FEEDBACK_PER_HOUR) throw new HttpException('Too many replies for this invitation. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    const [row] = await this.db
      .insert(eventFeedback)
      .values({ eventId: event.id, name: input.name, verdict: input.verdict, message: input.message?.trim() || null })
      .returning();
    void this.tellHost(event, row!).catch(() => undefined);
    return { id: row!.id, name: row!.name, verdict: row!.verdict, message: row!.message, createdAt: row!.createdAt.toISOString() };
  }

  /** Emails the host about the first reply in an hour; replies after it wait in the app. */
  private async tellHost(event: { id: string; userId: string; title: string }, fb: { name: string; verdict: 'approve' | 'change'; message: string | null }) {
    const first = await this.redis.set(`review:mail:${event.id}`, '1', 'EX', MAIL_EVERY_SEC, 'NX');
    if (first !== 'OK') return;
    await this.mail.toUser(event.userId, 'event.review', () => ({ eventTitle: event.title, eventId: event.id, name: fb.name, verdict: fb.verdict, message: fb.message, more: 0 }));
  }
}

const resetSchema = z.object({ reset: z.boolean().optional() }).optional();
const keyQuery = z.string().max(64);
const feedbackBody = reviewFeedbackSchema.extend({ key: keyQuery });

@Controller('events/:id/review')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  link(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.reviews.link(user, id);
  }

  @Post()
  @RateLimit({ limit: 30, windowSec: 3600 })
  open(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @ZBody(resetSchema) body: z.infer<typeof resetSchema>) {
    return this.reviews.open(user, id, Boolean(body?.reset));
  }

  @Delete()
  close(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.reviews.close(user, id);
  }

  @Get('feedback')
  feedback(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.reviews.feedbackFor(user, id);
  }

  @Delete('feedback/:fid')
  @HttpCode(204)
  async removeFeedback(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @UuidParam('fid') fid: string) {
    await this.reviews.removeFeedback(user, id, fid);
  }
}

/** The no-login side. The key travels as `?k=` / in the body, so request logs redact it. */
@Public()
@Controller('public/review')
export class PublicReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  @RateLimit({ limit: 120, windowSec: 600, by: 'ip' })
  page(@Query('k') key = '') {
    return this.reviews.page(key);
  }

  @Post('feedback')
  @RateLimit({ limit: 20, windowSec: 600, by: 'ip' })
  add(@ZBody(feedbackBody) body: z.infer<typeof feedbackBody>) {
    const { key, ...input } = body;
    return this.reviews.addFeedback(key, input);
  }
}

@Module({
  controllers: [ReviewsController, PublicReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
