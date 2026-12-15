import { Module } from '@nestjs/common';
import { PublicationsService } from './publications.service.js';
import { PublicationsController } from './publications.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { PublicMediaModule } from '../public-media/public-media.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule, PublicMediaModule],
  providers: [PublicationsService],
  controllers: [PublicationsController],
})
export class PublicationsModule {}
