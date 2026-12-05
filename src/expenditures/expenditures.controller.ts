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

import { ExpendituresService } from './expenditures.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateExpenditureDto } from './dto/create-expenditure.dto.js';
import { DecideExpenditureDto } from './dto/decide-expenditure.dto.js';
import { PayExpenditureDto } from './dto/pay-expenditure.dto.js';
import { UpdateExpenditureDto } from './dto/update-expenditure.dto.js';

// There is deliberately no delete route
@Controller('projects/:projectId/budgets/:budgetId/expenditures')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ExpendituresController {
  constructor(private readonly expendituresService: ExpendituresService) {}

  // GET BUDGET EXPENDITURES
  @Get()
  @Permissions('expenditures.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
  ) {
    return this.expendituresService.findAll(userId, projectId, budgetId);
  }

  // GET ONE EXPENDITURE BY ID
  @Get(':id')
  @Permissions('expenditures.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.expendituresService.findOne(userId, projectId, budgetId, id);
  }

  // RECORD EXPENDITURE
  @Post()
  @Permissions('expenditures.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Body() dto: CreateExpenditureDto,
  ) {
    return this.expendituresService.create(userId, projectId, budgetId, dto);
  }

  // EDIT DRAFT
  @Patch(':id')
  @Permissions('expenditures.create')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenditureDto,
  ) {
    return this.expendituresService.update(
      userId,
      projectId,
      budgetId,
      id,
      dto,
    );
  }

  // SUBMIT DRAFT
  @Patch(':id/submission')
  @Permissions('expenditures.create')
  submit(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.expendituresService.submit(userId, projectId, budgetId, id);
  }

  // APPROVE OR REJECT
  @Patch(':id/approval')
  @Permissions('expenditures.approve')
  decide(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideExpenditureDto,
  ) {
    return this.expendituresService.decide(
      userId,
      projectId,
      budgetId,
      id,
      dto,
    );
  }

  // MARK AS PAID
  @Patch(':id/payment')
  @Permissions('expenditures.pay')
  pay(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PayExpenditureDto,
  ) {
    return this.expendituresService.pay(userId, projectId, budgetId, id, dto);
  }
}
