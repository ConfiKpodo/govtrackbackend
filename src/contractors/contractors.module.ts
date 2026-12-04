import { Module } from '@nestjs/common';
import { ContractorsService } from './contractors.service.js';
import { ContractorsController } from './contractors.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [ContractorsService],
  controllers: [ContractorsController],
  exports: [ContractorsService],
})
export class ContractorsModule {}
