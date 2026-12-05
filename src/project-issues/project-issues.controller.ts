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

import { ProjectIssuesService } from './project-issues.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateProjectIssueDto } from './dto/create-project-issue.dto.js';
import { IssueClosureDto } from './dto/issue-closure.dto.js';
import { IssueProgressDto } from './dto/issue-progress.dto.js';
import { UpdateProjectIssueDto } from './dto/update-project-issue.dto.js';

@Controller('projects/:projectId/issues')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProjectIssuesController {
  constructor(private readonly issuesService: ProjectIssuesService) {}

  // GET PROJECT ISSUES
  @Get()
  @Permissions('project_issues.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.issuesService.findAll(userId, projectId);
  }

  // GET ONE ISSUE BY ID
  @Get(':id')
  @Permissions('project_issues.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.issuesService.findOne(userId, projectId, id);
  }

  // REPORT ISSUE
  @Post()
  @Permissions('project_issues.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateProjectIssueDto,
  ) {
    return this.issuesService.create(userId, projectId, dto);
  }

  // EDIT AND ASSIGN ISSUE
  @Patch(':id')
  @Permissions('project_issues.manage')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectIssueDto,
  ) {
    return this.issuesService.update(userId, projectId, id, dto);
  }

  // WORK ON ISSUE (ASSIGNEE)
  @Patch(':id/progress')
  @Permissions('project_issues.update')
  progress(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueProgressDto,
  ) {
    return this.issuesService.progress(userId, projectId, id, dto);
  }

  // CLOSE OR REOPEN ISSUE
  @Patch(':id/closure')
  @Permissions('project_issues.manage')
  closure(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueClosureDto,
  ) {
    return this.issuesService.closure(userId, projectId, id, dto);
  }
}
