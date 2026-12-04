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

import { FundingSourcesService } from './funding-sources.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateFundingSourceDto } from './dto/create-funding-source.dto.js';
import { UpdateFundingSourceDto } from './dto/update-funding-source.dto.js';

@Controller('funding-sources')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FundingSourcesController {
  constructor(private readonly fundingSourcesService: FundingSourcesService) {}

  // GET ALL FUNDING SOURCES
  @Get()
  @Permissions('funding_sources.read')
  findAll() {
    return this.fundingSourcesService.findAll();
  }

  // GET ONE FUNDING SOURCE BY ID
  @Get(':id')
  @Permissions('funding_sources.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.fundingSourcesService.findOne(id);
  }

  // CREATE FUNDING SOURCE
  @Post()
  @Permissions('funding_sources.create')
  create(@Body() dto: CreateFundingSourceDto) {
    return this.fundingSourcesService.create(dto);
  }

  // UPDATE FUNDING SOURCE
  @Patch(':id')
  @Permissions('funding_sources.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFundingSourceDto,
  ) {
    return this.fundingSourcesService.update(id, dto);
  }

  // DELETE FUNDING SOURCE
  @Delete(':id')
  @Permissions('funding_sources.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.fundingSourcesService.remove(id);
  }
}
