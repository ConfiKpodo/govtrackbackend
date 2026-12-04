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

import { AgenciesService } from './agencies.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateAgencyDto } from './dto/create-agency.dto.js';
import { UpdateAgencyDto } from './dto/update-agency.dto.js';

@Controller('agencies')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AgenciesController {
  constructor(private readonly agenciesService: AgenciesService) {}

  // GET ALL AGENCIES
  @Get()
  @Permissions('agencies.read')
  findAll() {
    return this.agenciesService.findAll();
  }

  // GET ONE AGENCY BY ID
  @Get(':id')
  @Permissions('agencies.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.agenciesService.findOne(id);
  }

  // CREATE AGENCY
  @Post()
  @Permissions('agencies.create')
  create(@Body() dto: CreateAgencyDto) {
    return this.agenciesService.create(dto);
  }

  // UPDATE AGENCY
  @Patch(':id')
  @Permissions('agencies.update')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAgencyDto) {
    return this.agenciesService.update(id, dto);
  }

  // DEACTIVATE AGENCY
  @Delete(':id')
  @Permissions('agencies.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.agenciesService.remove(id);
  }
}
