import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class DecideExpenditureDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision: 'APPROVED' | 'REJECTED';

  // Required when rejecting. Kept in the audit log.
  @ValidateIf(
    (dto, value) => dto.decision === 'REJECTED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  remarks?: string;
}
