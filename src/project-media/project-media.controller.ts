import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiProduces } from '@nestjs/swagger';
import { serveFile, StorageDisk, type StoredUpload } from '@nestjs/storage';
import type { Request, Response } from 'express';

import { ProjectMediaService } from './project-media.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ProjectAccessGuard } from '../projects/project-access.guard.js';
import { ListMediaDto } from './dto/list-media.dto.js';
import { UpdateMediaDto } from './dto/update-media.dto.js';
import { UploadMediaDto } from './dto/upload-media.dto.js';
import { UploadMediaFormDto } from './dto/upload-media-form.dto.js';
import { MediaUploadInterceptor } from './media-upload.js';

@Controller('projects/:projectId/media')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProjectMediaController {
  constructor(
    private readonly mediaService: ProjectMediaService,
    private readonly disk: StorageDisk,
  ) {}

  // GET PROJECT MEDIA
  @Get()
  @Permissions('project_media.read')
  findAll(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: ListMediaDto,
  ) {
    return this.mediaService.findAll(userId, projectId, query.inspection_id);
  }

  // GET ONE MEDIA RECORD
  @Get(':id')
  @Permissions('project_media.read')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.mediaService.findOne(userId, projectId, id);
  }

  // GET THE FILE ITSELF (supports Range requests, for video)
  @Get(':id/file')
  @ApiProduces('application/octet-stream')
  @Permissions('project_media.read')
  async file(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { key, fileName } = await this.mediaService.findFile(
      userId,
      projectId,
      id,
    );

    return serveFile(this.disk, key, {
      req,
      res,
      filename: fileName,
      disposition: 'inline',
    });
  }

  // EDIT DETAILS (the uploader, or project_media.update; see the service)
  @Patch(':id')
  @Permissions('project_media.read')
  update(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMediaDto,
  ) {
    return this.mediaService.update(userId, projectId, id, dto);
  }

  // DELETE MEDIA
  @Delete(':id')
  @Permissions('project_media.delete')
  remove(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.mediaService.remove(userId, projectId, id);
  }

  // UPLOAD FILE (multipart/form-data)
  @Post()
  @Permissions('project_media.upload')
  @UseGuards(ProjectAccessGuard)
  @UseInterceptors(MediaUploadInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadMediaFormDto })
  create(
    @CurrentUser('id') userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UploadMediaDto,
    @UploadedFile() file?: StoredUpload,
  ) {
    return this.mediaService.create(userId, projectId, dto, file);
  }
}
