import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { InspectionsService } from './inspections.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateInspectionDto } from './dto/create-inspection.dto.js';
import { ReviewInspectionDto } from './dto/review-inspection.dto.js';
import { UpdateInspectionDto } from './dto/update-inspection.dto.js';

@Controller('projects/:projectId/inspections')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class InspectionsController {
  constructor(private readonly inspectionsService: InspectionsService) {}

  // GET PROJECT INSPECTIONS
  @Get()
  @Permissions('inspections.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.inspectionsService.findAll(userId, projectId);
  }

  // GET ONE INSPECTION BY ID
  @Get(':id')
  @Permissions('inspections.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.inspectionsService.findOne(userId, projectId, id);
  }

  // RECORD INSPECTION
  @Post()
  @Permissions('inspections.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateInspectionDto,
  ) {
    return this.inspectionsService.create(userId, projectId, dto);
  }

  // EDIT INSPECTION (the inspector, or inspections.update; see the service)
  @Patch(':id')
  @Permissions('inspections.read')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInspectionDto,
  ) {
    return this.inspectionsService.update(userId, projectId, id, dto);
  }

  // DELETE INSPECTION
  @Delete(':id')
  @Permissions('inspections.delete')
  remove(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.inspectionsService.remove(userId, projectId, id);
  }

  // REVIEW INSPECTION
  @Patch(':id/review')
  @Permissions('inspections.review')
  review(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewInspectionDto,
  ) {
    return this.inspectionsService.review(userId, projectId, id, dto);
  }
}
