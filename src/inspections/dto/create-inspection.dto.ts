import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import {
  IsLatitudeValue,
  IsLongitudeValue,
} from '../../common/utils/coordinates.js';

export const INSPECTION_TYPES = [
  'ROUTINE',
  'FOLLOW_UP',
  'QUALITY_CHECK',
  'COMPLETION',
  'SPECIAL',
];

export class CreateInspectionDto {
  // Defaults to now
  @IsOptional()
  @IsISO8601({ strict: true })
  inspection_date?: string;

  @IsOptional()
  @IsIn(INSPECTION_TYPES)
  inspection_type?: string;

  @IsString()
  @IsNotEmpty()
  findings: string;

  @IsOptional()
  @IsString()
  quality_assessment?: string;

  @IsOptional()
  @IsString()
  recommendations?: string;

  @IsLatitudeValue()
  latitude?: number;

  @IsLongitudeValue()
  longitude?: number;
}
