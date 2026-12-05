import { Module } from '@nestjs/common';
import { ProjectIssuesService } from './project-issues.service.js';
import { ProjectIssuesController } from './project-issues.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  providers: [ProjectIssuesService],
  controllers: [ProjectIssuesController],
})
export class ProjectIssuesModule {}
