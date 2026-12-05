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

import { BudgetsService } from './budgets.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateBudgetDto } from './dto/create-budget.dto.js';
import { ReviseBudgetDto } from './dto/revise-budget.dto.js';

@Controller('projects/:projectId')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  // FINANCIAL SUMMARY
  @Get('financial-summary')
  @Permissions('project_budgets.read')
  summary(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.budgetsService.summary(userId, projectId);
  }

  // GET PROJECT BUDGETS
  @Get('budgets')
  @Permissions('project_budgets.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.budgetsService.findAll(userId, projectId);
  }

  // GET ONE BUDGET BY ID
  @Get('budgets/:id')
  @Permissions('project_budgets.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.budgetsService.findOne(userId, projectId, id);
  }

  // RECORD APPROVED BUDGET
  @Post('budgets')
  @Permissions('project_budgets.approve')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateBudgetDto,
  ) {
    return this.budgetsService.create(userId, projectId, dto);
  }

  // REVISE BUDGET
  @Patch('budgets/:id/revision')
  @Permissions('project_budgets.approve')
  revise(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviseBudgetDto,
  ) {
    return this.budgetsService.revise(userId, projectId, id, dto);
  }
}
