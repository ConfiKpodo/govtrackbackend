import { Module } from '@nestjs/common';
import { PublicPortalService } from './public-portal.service.js';
import { PublicPortalController } from './public-portal.controller.js';
import { BudgetsModule } from '../budgets/budgets.module.js';
import { MilestonesModule } from '../milestones/milestones.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';

// File storage is registered globally by ProjectMediaModule
@Module({
  imports: [PrismaModule, MilestonesModule, BudgetsModule],
  providers: [PublicPortalService],
  controllers: [PublicPortalController],
})
export class PublicPortalModule {}
