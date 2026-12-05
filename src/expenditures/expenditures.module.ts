import { Module } from '@nestjs/common';
import { ExpendituresService } from './expenditures.service.js';
import { ExpendituresController } from './expenditures.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { BudgetsModule } from '../budgets/budgets.module.js';

@Module({
  imports: [PrismaModule, BudgetsModule],
  providers: [ExpendituresService],
  controllers: [ExpendituresController],
})
export class ExpendituresModule {}
