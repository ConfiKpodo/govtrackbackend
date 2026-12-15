import { Module } from '@nestjs/common';
import { PublicPortalService } from './public-portal.service.js';
import { PublicPortalController } from './public-portal.controller.js';
import { BudgetsModule } from '../budgets/budgets.module.js';
import { MilestonesModule } from '../milestones/milestones.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PublicMediaModule } from '../public-media/public-media.module.js';

// File storage is registered globally by ProjectMediaModule
@Module({
  imports: [PrismaModule, MilestonesModule, BudgetsModule, PublicMediaModule],
  providers: [PublicPortalService],
  controllers: [PublicPortalController],
})
export class PublicPortalModule {}
