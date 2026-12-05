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

import { ProgressReportsService } from './progress-reports.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateProgressReportDto } from './dto/create-progress-report.dto.js';
import { ReviewProgressReportDto } from './dto/review-progress-report.dto.js';

// Reports are history: a revision is submitted as a new report
@Controller('projects/:projectId/progress-reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProgressReportsController {
  constructor(private readonly reportsService: ProgressReportsService) {}

  // GET PROJECT REPORTS
  @Get()
  @Permissions('progress_reports.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.reportsService.findAll(userId, projectId);
  }

  // GET ONE REPORT BY ID
  @Get(':id')
  @Permissions('progress_reports.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reportsService.findOne(userId, projectId, id);
  }

  // SUBMIT REPORT
  @Post()
  @Permissions('progress_reports.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateProgressReportDto,
  ) {
    return this.reportsService.create(userId, projectId, dto);
  }

  // REVIEW REPORT
  @Patch(':id/review')
  @Permissions('progress_reports.review')
  review(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewProgressReportDto,
  ) {
    return this.reportsService.review(userId, projectId, id, dto);
  }
}
