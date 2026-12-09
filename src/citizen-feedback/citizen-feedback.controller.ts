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
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { CitizenFeedbackService } from './citizen-feedback.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { FEEDBACK_RATE_LIMIT } from '../common/rate-limits.js';
import { FindFeedbackDto } from './dto/find-feedback.dto.js';
import { ModerateFeedbackDto } from './dto/moderate-feedback.dto.js';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto.js';

@Controller()
export class CitizenFeedbackController {
  constructor(private readonly feedbackService: CitizenFeedbackService) {}

  // SUBMIT (anyone, signed in or not)
  @Post('public/projects/:projectId/feedback')
  @Throttle(FEEDBACK_RATE_LIMIT)
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Send feedback. A token is optional',
  })
  submit(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SubmitFeedbackDto,
    @CurrentUser('id') userId: string | undefined,
  ) {
    return this.feedbackService.submit(projectId, dto, userId);
  }

  // MY FEEDBACK
  @Get('feedback/mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findMine(@CurrentUser('id') userId: string) {
    return this.feedbackService.findMine(userId);
  }

  // GET PROJECT FEEDBACK
  @Get('projects/:projectId/feedback')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('citizen_feedback.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: FindFeedbackDto,
  ) {
    return this.feedbackService.findAll(userId, projectId, query);
  }

  // GET ONE
  @Get('projects/:projectId/feedback/:id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('citizen_feedback.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feedbackService.findOne(userId, projectId, id);
  }

  // MODERATE
  @Patch('projects/:projectId/feedback/:id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('citizen_feedback.moderate')
  moderate(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModerateFeedbackDto,
  ) {
    return this.feedbackService.moderate(userId, projectId, id, dto);
  }
}
