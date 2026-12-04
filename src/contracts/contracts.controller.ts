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

import { ContractsService } from './contracts.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateContractDto } from './dto/create-contract.dto.js';
import { UpdateContractDto } from './dto/update-contract.dto.js';

// There is deliberately no delete route: set status to TERMINATED instead
@Controller('projects/:projectId/contracts')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  // GET PROJECT CONTRACTS
  @Get()
  @Permissions('contracts.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.contractsService.findAll(userId, projectId);
  }

  // GET ONE CONTRACT BY ID
  @Get(':id')
  @Permissions('contracts.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.contractsService.findOne(userId, projectId, id);
  }

  // CREATE CONTRACT
  @Post()
  @Permissions('contracts.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateContractDto,
  ) {
    return this.contractsService.create(userId, projectId, dto);
  }

  // UPDATE CONTRACT
  @Patch(':id')
  @Permissions('contracts.update')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContractDto,
  ) {
    return this.contractsService.update(userId, projectId, id, dto);
  }
}
