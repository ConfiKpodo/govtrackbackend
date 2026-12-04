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

import { RegionsService } from './regions.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateRegionDto } from './dto/create-region.dto.js';
import { UpdateRegionDto } from './dto/update-region.dto.js';

@Controller('regions')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RegionsController {
  constructor(private readonly regionsService: RegionsService) {}

  // GET ALL REGIONS
  @Get()
  @Permissions('regions.read')
  findAll() {
    return this.regionsService.findAll();
  }

  // GET ONE REGION BY ID
  @Get(':id')
  @Permissions('regions.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.regionsService.findOne(id);
  }

  // GET REGION WITH ITS DISTRICTS
  @Get(':id/districts')
  @Permissions('regions.read', 'districts.read')
  findRegionWithDistricts(@Param('id', ParseUUIDPipe) id: string) {
    return this.regionsService.findRegionWithDistricts(id);
  }

  // CREATE REGION
  @Post()
  @Permissions('regions.create')
  create(@Body() dto: CreateRegionDto) {
    return this.regionsService.create(dto);
  }

  // UPDATE REGION
  @Patch(':id')
  @Permissions('regions.update')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRegionDto) {
    return this.regionsService.update(id, dto);
  }

  // DELETE REGION
  @Delete(':id')
  @Permissions('regions.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.regionsService.remove(id);
  }
}
