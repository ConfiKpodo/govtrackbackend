import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class VerifyMilestoneUpdateDto {
  @IsIn(['VERIFIED', 'REJECTED'])
  verification_status: 'VERIFIED' | 'REJECTED';

  // Required when rejecting, so the submitter knows why
  @ValidateIf(
    (dto, value) =>
      dto.verification_status === 'REJECTED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  verification_remarks?: string;
}
