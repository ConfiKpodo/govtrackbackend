import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { FundReleasesService } from './fund-releases.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateFundReleaseDto } from './dto/create-fund-release.dto.js';

// Releases are financial history: they cannot be edited or deleted
@Controller('projects/:projectId/budgets/:budgetId/releases')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FundReleasesController {
  constructor(private readonly releasesService: FundReleasesService) {}

  // GET BUDGET RELEASES
  @Get()
  @Permissions('fund_releases.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
  ) {
    return this.releasesService.findAll(userId, projectId, budgetId);
  }

  // RECORD RELEASE
  @Post()
  @Permissions('fund_releases.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Body() dto: CreateFundReleaseDto,
  ) {
    return this.releasesService.create(userId, projectId, budgetId, dto);
  }
}
