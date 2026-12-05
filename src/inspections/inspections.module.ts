import { Module } from '@nestjs/common';
import { InspectionsService } from './inspections.service.js';
import { InspectionsController } from './inspections.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  providers: [InspectionsService],
  controllers: [InspectionsController],
})
export class InspectionsModule {}
