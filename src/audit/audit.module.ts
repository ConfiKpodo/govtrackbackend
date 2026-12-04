import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditContextInterceptor } from './audit-context.js';
import { AuditService } from './audit.service.js';
import { AuditLogsService } from './audit-logs.service.js';
import { AuditLogsController } from './audit-logs.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

// Global, because every module that writes data records it here
@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    AuditService,
    AuditLogsService,
    { provide: APP_INTERCEPTOR, useClass: AuditContextInterceptor },
  ],
  controllers: [AuditLogsController],
  exports: [AuditService],
})
export class AuditModule {}
