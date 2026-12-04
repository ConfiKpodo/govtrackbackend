import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { ProjectAssignmentsService } from './project-assignments.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateProjectAssignmentDto } from './dto/create-project-assignment.dto.js';

@Controller('projects/:projectId/assignments')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProjectAssignmentsController {
  constructor(private readonly assignmentsService: ProjectAssignmentsService) {}

  // GET PROJECT ASSIGNMENTS
  @Get()
  @Permissions('project_assignments.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.assignmentsService.findAll(userId, projectId);
  }

  // ASSIGN USER TO PROJECT
  @Post()
  @Permissions('project_assignments.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateProjectAssignmentDto,
  ) {
    return this.assignmentsService.create(userId, projectId, dto);
  }

  // END ASSIGNMENT
  @Delete(':assignmentId')
  @Permissions('project_assignments.delete')
  remove(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ) {
    return this.assignmentsService.remove(userId, projectId, assignmentId);
  }
}
