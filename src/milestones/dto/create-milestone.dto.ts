import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

// Matches the chk_milestone_status constraint
export const MILESTONE_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'DELAYED',
  'CANCELLED',
];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreateMilestoneDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  // Share of the project, as a percentage
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  weight: number;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'start_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  start_date?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'due_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  due_date?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(MILESTONE_STATUSES)
  status?: string;
}
