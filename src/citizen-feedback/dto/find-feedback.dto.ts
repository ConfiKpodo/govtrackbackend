import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { FEEDBACK_CATEGORIES } from './submit-feedback.dto.js';

export class FindFeedbackDto {
  @IsOptional()
  @IsIn(['NEW', 'UNDER_REVIEW', 'RESPONDED', 'RESOLVED', 'REJECTED'])
  status?: string;

  @IsOptional()
  @IsIn(FEEDBACK_CATEGORIES)
  feedback_category?: string;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
