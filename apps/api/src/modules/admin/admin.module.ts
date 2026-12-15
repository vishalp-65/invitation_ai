import { Module } from '@nestjs/common';
import { OpsModule } from '../ops/ops.module.js';
import { AccountController } from './account.controller.js';
import { AccountErasureService } from './account-erasure.service.js';
import { AdminAccessModule } from './admin-access.js';
import { AdminAnalyticsService } from './admin-analytics.service.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import { AdminController } from './admin.controller.js';
import { AdminReportStore } from './admin-report-store.js';
import { AdminManageController } from './admin-manage.controller.js';
import { AdminManageService } from './admin-manage.service.js';
import { AdminInsightsService } from './admin-insights.service.js';
import { AdminOffersService } from './admin-offers.service.js';
import { AdminService } from './admin.service.js';
import { AdminSystemService } from './admin-system.service.js';
import { AdminUsersService } from './admin-users.service.js';

@Module({
  imports: [AdminAccessModule, OpsModule],
  controllers: [AdminController, AdminManageController, AccountController],
  providers: [AdminReportStore, AdminService, AdminUsersService, AdminCatalogService, AdminOffersService, AccountErasureService, AdminManageService, AdminAnalyticsService, AdminInsightsService, AdminSystemService],
})
export class AdminModule {}
