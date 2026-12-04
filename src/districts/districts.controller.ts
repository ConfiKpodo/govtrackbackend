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

import { DistrictsService } from './districts.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateDistrictDto } from './dto/create-district.dto.js';
import { UpdateDistrictDto } from './dto/update-district.dto.js';

@Controller('districts')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DistrictsController {
  constructor(private readonly districtsService: DistrictsService) {}

  // GET ALL DISTRICTS
  @Get()
  @Permissions('districts.read')
  findAll() {
    return this.districtsService.findAll();
  }

  // GET ONE DISTRICT BY ID
  @Get(':id')
  @Permissions('districts.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.districtsService.findOne(id);
  }

  // CREATE DISTRICT
  @Post()
  @Permissions('districts.create')
  create(@Body() dto: CreateDistrictDto) {
    return this.districtsService.create(dto);
  }

  // UPDATE DISTRICT
  @Patch(':id')
  @Permissions('districts.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDistrictDto,
  ) {
    return this.districtsService.update(id, dto);
  }

  // DELETE DISTRICT
  @Delete(':id')
  @Permissions('districts.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.districtsService.remove(id);
  }
}
