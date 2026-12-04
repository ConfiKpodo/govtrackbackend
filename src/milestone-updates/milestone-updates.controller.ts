import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { MilestoneUpdatesService } from './milestone-updates.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateMilestoneUpdateDto } from './dto/create-milestone-update.dto.js';
import { VerifyMilestoneUpdateDto } from './dto/verify-milestone-update.dto.js';

// Updates are history: they can be verified or rejected, never edited
@Controller('projects/:projectId/milestones/:milestoneId/updates')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MilestoneUpdatesController {
  constructor(private readonly updatesService: MilestoneUpdatesService) {}

  // GET MILESTONE UPDATES
  @Get()
  @Permissions('milestone_updates.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
  ) {
    return this.updatesService.findAll(userId, projectId, milestoneId);
  }

  // SUBMIT UPDATE
  @Post()
  @Permissions('milestone_updates.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Body() dto: CreateMilestoneUpdateDto,
  ) {
    return this.updatesService.create(userId, projectId, milestoneId, dto);
  }

  // VERIFY OR REJECT UPDATE
  @Patch(':id/verification')
  @Permissions('milestone_updates.verify')
  verify(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyMilestoneUpdateDto,
  ) {
    return this.updatesService.verify(userId, projectId, milestoneId, id, dto);
  }
}
