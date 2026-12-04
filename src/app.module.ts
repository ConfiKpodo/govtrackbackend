import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';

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

export const { ObserveModule, ObserveInstrument } =
  createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    PrismaModule,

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
  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}