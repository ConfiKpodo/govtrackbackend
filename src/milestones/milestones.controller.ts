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

import { MilestonesService } from './milestones.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateMilestoneDto } from './dto/create-milestone.dto.js';
import { UpdateMilestoneDto } from './dto/update-milestone.dto.js';

// There is deliberately no delete route: set status to CANCELLED instead
@Controller('projects/:projectId')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  // OFFICIAL PROJECT PROGRESS
  @Get('progress')
  @Permissions('milestones.read')
  progress(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.milestonesService.progress(userId, projectId);
  }

  // GET PROJECT MILESTONES
  @Get('milestones')
  @Permissions('milestones.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.milestonesService.findAll(userId, projectId);
  }

  // GET ONE MILESTONE BY ID
  @Get('milestones/:id')
  @Permissions('milestones.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.milestonesService.findOne(userId, projectId, id);
  }

  // CREATE MILESTONE
  @Post('milestones')
  @Permissions('milestones.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.milestonesService.create(userId, projectId, dto);
  }

  // UPDATE MILESTONE
  @Patch('milestones/:id')
  @Permissions('milestones.update')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.milestonesService.update(userId, projectId, id, dto);
  }
}
