import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { PROJECT_ORIGINS, PROJECT_STATUSES } from './project.constants.js';

export class FindProjectsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  // Matches the title or project code
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(PROJECT_STATUSES)
  status?: string;

  @IsOptional()
  @IsIn(PROJECT_ORIGINS)
  origin_type?: string;

  @IsOptional()
  @IsString()
  sector?: string;

  @IsOptional()
  @IsUUID()
  ministry_id?: string;

  @IsOptional()
  @IsUUID()
  agency_id?: string;

  @IsOptional()
  @IsUUID()
  region_id?: string;

  @IsOptional()
  @IsUUID()
  district_id?: string;
}
