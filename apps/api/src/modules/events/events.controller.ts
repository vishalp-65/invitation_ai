import { createEventSchema, INSIGHT_DAYS, saveDesignSchema, syncDesignSchema, updateEventSchema, type CreateEventInput, type InsightDays, type SaveDesignInput, type SyncDesignInput, type UpdateEventInput } from '@cardai/shared';
import { Controller, Delete, Get, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, RateLimit, type AuthUser } from '../../common/auth.decorators.js';
import { UuidParam, ZBody, ZQuery } from '../../common/zod.js';
import { EventDeletionService } from './event-deletion.service.js';
import { EventInsightsService } from './event-insights.service.js';
import { EventsService } from './events.service.js';

const insightsQuery = z.object({
  days: z.coerce
    .number()
    .refine((d): d is InsightDays => (INSIGHT_DAYS as readonly number[]).includes(d))
    .default(30),
});

@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly deletion: EventDeletionService,
    private readonly insights: EventInsightsService,
  ) {}

  @Post()
  @RateLimit({ limit: 30, windowSec: 3600 })
  create(@CurrentUser() user: AuthUser, @ZBody(createEventSchema) body: CreateEventInput) {
    return this.events.create(user, body);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.events.list(user);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.events.getDto(user, id);
  }

  /** Opens, people reached, replies and wishes of one invitation, for its host and co-hosts. */
  @Get(':id/insights')
  insightsOf(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @ZQuery(insightsQuery) q: z.infer<typeof insightsQuery>) {
    return this.insights.forEvent(user, id, q.days);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @ZBody(updateEventSchema) body: UpdateEventInput) {
    return this.events.update(user, id, body);
  }

  /** Editor autosave (debounced on the client). */
  @Put(':id/design')
  @RateLimit({ limit: 600, windowSec: 3600 })
  saveDesign(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @ZBody(saveDesignSchema) body: SaveDesignInput) {
    return this.events.saveDesign(user, id, body.design);
  }

  /** Editor sync: batched changes since `base` (see syncDesignSchema). */
  @Patch(':id/design')
  @RateLimit({ limit: 1200, windowSec: 3600 })
  syncDesign(@CurrentUser() user: AuthUser, @UuidParam('id') id: string, @ZBody(syncDesignSchema) body: SyncDesignInput) {
    return this.events.syncDesign(user, id, body);
  }

  @Post(':id/publish')
  publish(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.events.setStatus(user, id, 'published');
  }

  @Post(':id/unpublish')
  unpublish(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.events.setStatus(user, id, 'draft');
  }

  @Post(':id/duplicate')
  duplicate(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.events.duplicate(user, id);
  }

  /** Permanent: erases the invitation and frees its links (owner only). */
  @Delete(':id')
  @RateLimit({ limit: 60, windowSec: 3600 })
  remove(@CurrentUser() user: AuthUser, @UuidParam('id') id: string) {
    return this.deletion.remove(user, id);
  }
}
