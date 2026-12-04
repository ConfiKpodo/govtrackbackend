import { Controller, Get, Query, UseGuards } from '@nestjs/common';

import { AuditLogsService } from './audit-logs.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { FindAuditLogsDto } from './dto/find-audit-logs.dto.js';

// Read only: audit records are never changed through the API
@Controller('audit-logs')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  // SEARCH AUDIT LOGS
  @Get()
  @Permissions('audit_logs.read')
  findAll(@Query() query: FindAuditLogsDto) {
    return this.auditLogsService.findAll(query);
  }
}
