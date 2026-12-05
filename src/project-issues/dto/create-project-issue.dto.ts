import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export const ISSUE_CATEGORIES = [
  'FINANCIAL',
  'CONTRACTOR',
  'TECHNICAL',
  'MATERIALS',
  'LAND_ACQUISITION',
  'ENVIRONMENTAL',
  'COMMUNITY',
  'WEATHER',
  'OTHER',
];

export const ISSUE_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export class CreateProjectIssueDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsIn(ISSUE_CATEGORIES)
  issue_category: string;

  @IsOptional()
  @IsIn(ISSUE_SEVERITIES)
  severity?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'target_resolution_date must be YYYY-MM-DD',
  })
  @IsISO8601({ strict: true })
  target_resolution_date?: string | null;
}
