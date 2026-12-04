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

import { ContractorsService } from './contractors.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateContractorDto } from './dto/create-contractor.dto.js';
import { UpdateContractorDto } from './dto/update-contractor.dto.js';

@Controller('contractors')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ContractorsController {
  constructor(private readonly contractorsService: ContractorsService) {}

  // GET ALL CONTRACTORS
  @Get()
  @Permissions('contractors.read')
  findAll() {
    return this.contractorsService.findAll();
  }

  // GET ONE CONTRACTOR BY ID
  @Get(':id')
  @Permissions('contractors.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.contractorsService.findOne(id);
  }

  // CREATE CONTRACTOR
  @Post()
  @Permissions('contractors.create')
  create(@Body() dto: CreateContractorDto) {
    return this.contractorsService.create(dto);
  }

  // UPDATE CONTRACTOR
  @Patch(':id')
  @Permissions('contractors.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContractorDto,
  ) {
    return this.contractorsService.update(id, dto);
  }

  // DELETE CONTRACTOR
  @Delete(':id')
  @Permissions('contractors.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.contractorsService.remove(id);
  }
}
