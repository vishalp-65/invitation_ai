import { Global, Module } from '@nestjs/common';
import { EventDeletionService } from './event-deletion.service.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';

@Global()
@Module({
  controllers: [EventsController],
  providers: [EventsService, EventDeletionService],
  exports: [EventsService],
})
export class EventsModule {}
