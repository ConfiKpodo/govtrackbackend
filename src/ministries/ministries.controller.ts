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

import { MinistriesService } from './ministries.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateMinistryDto } from './dto/create-ministry.dto.js';
import { UpdateMinistryDto } from './dto/update-ministry.dto.js';

@Controller('ministries')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MinistriesController {
  constructor(private readonly ministriesService: MinistriesService) {}

  // GET ALL MINISTRIES
  @Get()
  @Permissions('ministries.read')
  findAll() {
    return this.ministriesService.findAll();
  }

  // GET ONE MINISTRY BY ID
  @Get(':id')
  @Permissions('ministries.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.ministriesService.findOne(id);
  }

  // GET MINISTRY WITH ITS AGENCIES
  @Get(':id/agencies')
  @Permissions('ministries.read', 'agencies.read')
  findMinistryWithAgencies(@Param('id', ParseUUIDPipe) id: string) {
    return this.ministriesService.findMinistryWithAgencies(id);
  }

  // CREATE MINISTRY
  @Post()
  @Permissions('ministries.create')
  create(@Body() dto: CreateMinistryDto) {
    return this.ministriesService.create(dto);
  }

  // UPDATE MINISTRY
  @Patch(':id')
  @Permissions('ministries.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMinistryDto,
  ) {
    return this.ministriesService.update(id, dto);
  }

  // DEACTIVATE MINISTRY
  @Delete(':id')
  @Permissions('ministries.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.ministriesService.remove(id);
  }
}
