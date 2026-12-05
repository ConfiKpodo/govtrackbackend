import { IsISO8601, IsNotEmpty, IsString, Matches } from 'class-validator';
import { IsMoney } from '../../common/utils/money.js';

export class ReviseBudgetDto {
  @IsMoney({ allowZero: true })
  approved_amount: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'approval_date must be YYYY-MM-DD',
  })
  @IsISO8601({ strict: true })
  approval_date: string;

  @IsString()
  @IsNotEmpty()
  reason: string;
}
