import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

// Matches the chk_contract_status constraint
export const CONTRACT_STATUSES = [
  'DRAFT',
  'AWARDED',
  'ACTIVE',
  'COMPLETED',
  'TERMINATED',
  'SUSPENDED',
];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreateContractDto {
  @IsUUID()
  contractor_id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  contract_number: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  contract_title: string;

  @IsOptional()
  @IsString()
  description?: string;

  // A string, so that money never passes through floating point
  @Matches(/^\d{1,16}(\.\d{1,2})?$/, {
    message:
      'contract_amount must be a string such as "1500000.00" with at most 2 decimal places',
  })
  contract_amount: string;

  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3-letter code' })
  currency?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'award_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  award_date?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'start_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  start_date?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'end_date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  end_date?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(CONTRACT_STATUSES)
  status?: string;
}
