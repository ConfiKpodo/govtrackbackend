import { Module } from '@nestjs/common';
import { RolesService } from './roles.service.js';
import { RolesController } from './roles.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
   imports: [PrismaModule],
  providers: [RolesService],
  controllers: [RolesController]
})
export class RolesModule {}
