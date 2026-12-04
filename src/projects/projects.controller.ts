import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { ProjectsService } from './projects.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { FindProjectsDto } from './dto/find-projects.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

// There is deliberately no delete route: set status to CANCELLED instead
@Controller('projects')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  // GET ALL PROJECTS
  @Get()
  @Permissions('projects.read')
  findAll(@CurrentUser('id') userId: string, @Query() query: FindProjectsDto) {
    return this.projectsService.findAll(userId, query);
  }

  // GET ONE PROJECT BY ID
  @Get(':id')
  @Permissions('projects.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.projectsService.findOne(userId, id);
  }

  // CREATE PROJECT
  @Post()
  @Permissions('projects.create')
  create(@CurrentUser('id') userId: string, @Body() dto: CreateProjectDto) {
    return this.projectsService.create(userId, dto);
  }

  // UPDATE PROJECT
  @Patch(':id')
  @Permissions('projects.update')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(userId, id, dto);
  }
}
