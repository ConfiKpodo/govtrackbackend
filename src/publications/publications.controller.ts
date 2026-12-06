import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { PublicationsService } from './publications.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreatePublicationDto } from './dto/create-publication.dto.js';
import { ReviewPublicationDto } from './dto/review-publication.dto.js';
import { SelectMediaDto } from './dto/select-media.dto.js';
import { UnpublishDto } from './dto/unpublish.dto.js';
import { UpdatePublicationDto } from './dto/update-publication.dto.js';

// A project has one publication; it is never deleted
@Controller('projects/:projectId/publication')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PublicationsController {
  constructor(private readonly publicationsService: PublicationsService) {}

  // GET PUBLICATION
  @Get()
  @Permissions('publications.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.publicationsService.findOne(userId, projectId);
  }

  // CREATE DRAFT
  @Post()
  @Permissions('publications.create')
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreatePublicationDto,
  ) {
    return this.publicationsService.create(userId, projectId, dto);
  }

  // EDIT CONTENT
  @Patch()
  @Permissions('publications.update')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdatePublicationDto,
  ) {
    return this.publicationsService.update(userId, projectId, dto);
  }

  // CHOOSE PUBLIC FILES
  @Put('media')
  @Permissions('publications.update')
  selectMedia(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SelectMediaDto,
  ) {
    return this.publicationsService.selectMedia(
      userId,
      projectId,
      dto.media_ids,
    );
  }

  // SUBMIT FOR REVIEW
  @Patch('submission')
  @Permissions('publications.update')
  submit(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.publicationsService.submit(userId, projectId);
  }

  // APPROVE, REJECT OR RETURN FOR REVISION
  @Patch('review')
  @Permissions('publications.review')
  review(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: ReviewPublicationDto,
  ) {
    return this.publicationsService.review(userId, projectId, dto);
  }

  // PUBLISH
  @Patch('publish')
  @Permissions('publications.publish')
  publish(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.publicationsService.publish(userId, projectId);
  }

  // UNPUBLISH
  @Patch('unpublish')
  @Permissions('publications.publish')
  unpublish(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UnpublishDto,
  ) {
    return this.publicationsService.unpublish(userId, projectId, dto.reason);
  }
}
