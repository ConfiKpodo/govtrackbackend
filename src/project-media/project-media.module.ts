import { Module } from '@nestjs/common';
import { ProjectMediaService } from './project-media.service.js';
import { ProjectMediaController } from './project-media.controller.js';
import { UploadsStorageModule } from './uploads-storage.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule, UploadsStorageModule],
  providers: [ProjectMediaService],
  controllers: [ProjectMediaController],
})
export class ProjectMediaModule {}
