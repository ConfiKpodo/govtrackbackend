import {
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreateProgressReportDto {
  @Matches(DATE_ONLY, { message: 'report_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  report_date: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'reporting_period_start must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  reporting_period_start?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'reporting_period_end must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  reporting_period_end?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  implementation_stage?: string;

  // The submitter's estimate; official progress comes from verified updates
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  reported_progress: number;

  @IsOptional()
  @IsString()
  activities_completed?: string;

  @IsOptional()
  @IsString()
  activities_pending?: string;

  @IsOptional()
  @IsString()
  challenges?: string;

  @IsOptional()
  @IsString()
  recommendations?: string;
}
