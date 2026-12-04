import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PROJECT_ORIGINS, PROJECT_STATUSES } from './project.constants.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  project_code: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  objectives?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  sector: string;

  @IsUUID()
  ministry_id: string;

  @IsOptional()
  @IsUUID()
  agency_id?: string;

  @IsUUID()
  region_id: string;

  @IsOptional()
  @IsUUID()
  district_id?: string;

  @IsOptional()
  @IsString()
  location_description?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  // Not nullable: omit to use the database default
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(PROJECT_ORIGINS)
  origin_type?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(PROJECT_STATUSES)
  status?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'start_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  start_date?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'expected_end_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  expected_end_date?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'actual_end_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  actual_end_date?: string;
}
