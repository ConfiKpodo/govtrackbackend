import { Module } from '@nestjs/common';
import { FundReleasesService } from './fund-releases.service.js';
import { FundReleasesController } from './fund-releases.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { BudgetsModule } from '../budgets/budgets.module.js';

@Module({
  imports: [PrismaModule, BudgetsModule],
  providers: [FundReleasesService],
  controllers: [FundReleasesController],
})
export class FundReleasesModule {}
