import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { redactQuery, redactUrl } from './common/http-hardening.js';
import { AuthGuard, RateLimitGuard, RolesGuard } from './common/guards.js';
import { InfraModule } from './infra/infra.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { FlagsModule, MaintenanceGuard } from './modules/flags/flags.module.js';
import { OpsModule } from './modules/ops/ops.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { OffersModule } from './modules/offers/offers.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { EntitlementsModule } from './modules/entitlements/entitlements.module.js';
import { EventsModule } from './modules/events/events.module.js';
import { GuestsModule } from './modules/guests/guests.module.js';
import { HealthController } from './modules/health/health.controller.js';
import { MailModule } from './modules/mail/mail.module.js';
import { MarketplaceModule } from './modules/marketplace/marketplace.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { MembersModule } from './modules/members/members.module.js';
import { FollowUpsModule } from './modules/follow-ups/follow-ups.module.js';
import { ErrorsModule } from './modules/errors/errors.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { PrintModule } from './modules/print/print.module.js';
import { RendersModule } from './modules/renders/renders.module.js';
import { ShortLinksModule } from './modules/short-links/short-links.module.js';
import { SitesModule } from './modules/sites/sites.module.js';
import { FilterTagsModule } from './modules/filter-tags/filter-tags.module.js';
import { TemplatesModule } from './modules/templates/templates.module.js';
import { UserTemplatesModule } from './modules/user-templates/user-templates.module.js';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';

const isDev = process.env.NODE_ENV !== 'production';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: isDev ? 'debug' : 'info',
        transport: isDev ? { target: 'pino-pretty', options: { singleLine: true } } : undefined,
        redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-noyta-client-sig"]', 'res.headers["set-cookie"]'],
        // Guest links, unlock keys and OAuth codes travel in the query string: keep them out of logs.
        serializers: {
          req: (req: { url?: string; query?: unknown }) => Object.assign(req, { url: redactUrl(req.url), query: redactQuery(req.query) }),
        },
        autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
      },
    }),
    InfraModule,
    AuditModule,
    FlagsModule,
    MailModule,
    AnalyticsModule,
    OffersModule,
    AuthModule,
    FilterTagsModule,
    TemplatesModule,
    EntitlementsModule,
    EventsModule,
    MediaModule,
    AiModule,
    RendersModule,
    PaymentsModule,
    ShortLinksModule,
    SitesModule,
    GuestsModule,
    MembersModule,
    FollowUpsModule,
    ErrorsModule,
    WhatsAppModule,
    PrintModule,
    ReviewsModule,
    MarketplaceModule,
    UserTemplatesModule,
    AdminModule,
    OpsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: authenticate → authorise roles → rate-limit (can key by user).
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Maintenance mode + kill switches, after auth so admins are recognised and never blocked.
    { provide: APP_GUARD, useClass: MaintenanceGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
