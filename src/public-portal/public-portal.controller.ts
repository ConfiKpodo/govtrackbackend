import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiProduces } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { serveFile, StorageDisk } from '@nestjs/storage';
import type { Request, Response } from 'express';

import { PUBLIC_FILE_RATE_LIMIT } from '../common/rate-limits.js';
import { PublicPortalService } from './public-portal.service.js';
import { SearchProjectsDto } from './dto/search-projects.dto.js';

// Open to anyone, with no sign-in. Only published information is returned
@Controller('public/projects')
export class PublicPortalController {
  constructor(
    private readonly portal: PublicPortalService,
    private readonly disk: StorageDisk,
  ) {}

  // SEARCH PUBLISHED PROJECTS
  @Get()
  search(@Query() query: SearchProjectsDto) {
    return this.portal.search(query);
  }

  // ONE PUBLISHED PROJECT
  @Get(':projectId')
  findOne(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.portal.findOne(projectId);
  }

  // A PUBLIC FILE
  @Get(':projectId/media/:mediaId/file')
  @ApiProduces('application/octet-stream')
  @Throttle(PUBLIC_FILE_RATE_LIMIT)
  async file(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { key, fileName } = await this.portal.findFile(projectId, mediaId);

    return serveFile(this.disk, key, {
      req,
      res,
      filename: fileName,
      disposition: 'inline',
      // Checked again each time, so that unpublishing takes effect at once
      cacheControl: 'no-cache',
    });
  }
}
