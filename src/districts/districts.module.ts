import { Module } from '@nestjs/common';
import { DistrictsService } from './districts.service.js';
import { DistrictsController } from './districts.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [DistrictsService],
  controllers: [DistrictsController],
  exports: [DistrictsService],
})
export class DistrictsModule {}
