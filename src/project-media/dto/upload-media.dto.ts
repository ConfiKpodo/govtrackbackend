import { IsIn, IsISO8601, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  IsLatitudeValue,
  IsLongitudeValue,
} from '../../common/utils/coordinates.js';

export const MEDIA_CATEGORIES = [
  'BEFORE',
  'DURING',
  'AFTER',
  'INSPECTION',
  'DOCUMENT',
  'VIDEO',
  'OTHER',
];

// The text fields sent alongside the file. Visibility cannot be chosen: media
// stays internal until a publication process exists
export class UploadMediaDto {
  @IsOptional()
  @IsIn(MEDIA_CATEGORIES)
  media_category?: string;

  @IsOptional()
  @IsString()
  caption?: string;

  @IsOptional()
  @IsUUID()
  inspection_id?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  captured_at?: string;

  @IsLatitudeValue()
  latitude?: number;

  @IsLongitudeValue()
  longitude?: number;
}
