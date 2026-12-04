import { Module } from '@nestjs/common';
import { ProjectAssignmentsService } from './project-assignments.service.js';
import { ProjectAssignmentsController } from './project-assignments.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  providers: [ProjectAssignmentsService],
  controllers: [ProjectAssignmentsController],
})
export class ProjectAssignmentsModule {}
