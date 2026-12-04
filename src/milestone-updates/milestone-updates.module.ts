import { Module } from '@nestjs/common';
import { MilestoneUpdatesService } from './milestone-updates.service.js';
import { MilestoneUpdatesController } from './milestone-updates.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { MilestonesModule } from '../milestones/milestones.module.js';

@Module({
  imports: [PrismaModule, MilestonesModule],
  providers: [MilestoneUpdatesService],
  controllers: [MilestoneUpdatesController],
})
export class MilestoneUpdatesModule {}
