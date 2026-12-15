import { Module } from '@nestjs/common';
import { PublicCopyService } from './public-copy.service.js';

// File storage is registered globally by ProjectMediaModule
@Module({
  providers: [PublicCopyService],
  exports: [PublicCopyService],
})
export class PublicMediaModule {}
