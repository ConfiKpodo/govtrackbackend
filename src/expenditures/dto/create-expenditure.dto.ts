import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';
import { IsMoney } from '../../common/utils/money.js';

export class CreateExpenditureDto {
  @IsMoney()
  amount: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'expenditure_date must be YYYY-MM-DD',
  })
  @IsISO8601({ strict: true })
  expenditure_date: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  // true keeps it as a DRAFT instead of sending it for approval
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  save_as_draft?: boolean;
}
