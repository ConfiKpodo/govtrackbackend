import { Module } from '@nestjs/common';
import { ProgressReportsService } from './progress-reports.service.js';
import { ProgressReportsController } from './progress-reports.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  providers: [ProgressReportsService],
  controllers: [ProgressReportsController],
})
export class ProgressReportsModule {}
