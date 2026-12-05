import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsMoney } from '../../common/utils/money.js';

// Currency is not accepted: a release always uses its budget's currency
export class CreateFundReleaseDto {
  @IsMoney()
  amount: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'release_date must be YYYY-MM-DD',
  })
  @IsISO8601({ strict: true })
  release_date: string;

  @IsOptional()
  @IsUUID()
  funding_source_id?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  reference_number?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
