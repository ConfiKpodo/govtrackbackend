import { Module } from '@nestjs/common';
import { MinistriesService } from './ministries.service.js';
import { MinistriesController } from './ministries.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [MinistriesService],
  controllers: [MinistriesController],
  exports: [MinistriesService],
})
export class MinistriesModule {}
