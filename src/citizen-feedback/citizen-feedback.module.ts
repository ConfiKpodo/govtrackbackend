import { Module } from '@nestjs/common';
import { CitizenFeedbackService } from './citizen-feedback.service.js';
import { CitizenFeedbackController } from './citizen-feedback.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [PrismaModule, ProjectsModule],
  providers: [CitizenFeedbackService],
  controllers: [CitizenFeedbackController],
})
export class CitizenFeedbackModule {}
