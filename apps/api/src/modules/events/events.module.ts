import { Global, Module } from '@nestjs/common';
import { EventDeletionService } from './event-deletion.service.js';
import { EventInsightsService } from './event-insights.service.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { PublicSiteCache } from './public-site-cache.js';

@Global()
@Module({
  controllers: [EventsController],
  providers: [EventsService, EventDeletionService, EventInsightsService, PublicSiteCache],
  exports: [EventsService, EventDeletionService, PublicSiteCache],
})
export class EventsModule {}
