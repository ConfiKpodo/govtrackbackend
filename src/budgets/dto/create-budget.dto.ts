import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsMoney } from '../../common/utils/money.js';

export class CreateBudgetDto {
  // Matches the chk_budget_year constraint
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year: number;

  @IsMoney({ allowZero: true })
  approved_amount: string;

  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3-letter code' })
  currency?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'approval_date must be YYYY-MM-DD',
  })
  @IsISO8601({ strict: true })
  approval_date: string;

  @IsOptional()
  @IsString()
  description?: string;
}
