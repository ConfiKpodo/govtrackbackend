import { Module } from '@nestjs/common';
import { FundingSourcesService } from './funding-sources.service.js';
import { FundingSourcesController } from './funding-sources.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [FundingSourcesService],
  controllers: [FundingSourcesController],
  exports: [FundingSourcesService],
})
export class FundingSourcesModule {}
