import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { createObserveModule } from '@nestjs/observe';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DEFAULT_RATE_LIMIT } from './common/rate-limits.js';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { UsersModule } from './users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RolesModule } from './roles/roles.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { AuthModule } from './auth/auth.module.js';
import { MinistriesModule } from './ministries/ministries.module.js';
import { AgenciesModule } from './agencies/agencies.module.js';
import { RegionsModule } from './regions/regions.module.js';
import { DistrictsModule } from './districts/districts.module.js';
import { ContractorsModule } from './contractors/contractors.module.js';
import { FundingSourcesModule } from './funding-sources/funding-sources.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { ProjectAssignmentsModule } from './project-assignments/project-assignments.module.js';
import { ContractsModule } from './contracts/contracts.module.js';
import { AuditModule } from './audit/audit.module.js';
import { MilestonesModule } from './milestones/milestones.module.js';
import { MilestoneUpdatesModule } from './milestone-updates/milestone-updates.module.js';
import { ProgressReportsModule } from './progress-reports/progress-reports.module.js';
import { BudgetsModule } from './budgets/budgets.module.js';
import { FundReleasesModule } from './fund-releases/fund-releases.module.js';
import { ExpendituresModule } from './expenditures/expenditures.module.js';
import { InspectionsModule } from './inspections/inspections.module.js';
import { ProjectIssuesModule } from './project-issues/project-issues.module.js';
import { ProjectMediaModule } from './project-media/project-media.module.js';
import { PublicationsModule } from './publications/publications.module.js';
import { PublicPortalModule } from './public-portal/public-portal.module.js';
import { CitizenFeedbackModule } from './citizen-feedback/citizen-feedback.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { HealthModule } from './health/health.module.js';
import { validateEnv } from './config/env.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),

    // Counts are held in memory, so each running instance limits separately
    ThrottlerModule.forRoot([DEFAULT_RATE_LIMIT]),

    PrismaModule,

    EventEmitterModule.forRoot(),

    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'govtrackbackend',
    }),

    UsersModule,

    RolesModule,

    PermissionsModule,

    AuthModule,

    MinistriesModule,

    AgenciesModule,

    RegionsModule,

    DistrictsModule,

    ContractorsModule,

    FundingSourcesModule,

    ProjectsModule,

    ProjectAssignmentsModule,

    ContractsModule,

    AuditModule,

    MilestonesModule,

    MilestoneUpdatesModule,

    ProgressReportsModule,

    BudgetsModule,

    FundReleasesModule,

    ExpendituresModule,

    InspectionsModule,

    ProjectIssuesModule,

    ProjectMediaModule,

    PublicationsModule,

    PublicPortalModule,

    CitizenFeedbackModule,

    NotificationsModule,

    HealthModule,
  ],

  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
