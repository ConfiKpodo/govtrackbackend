import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export const INSPECTION_DECISIONS = ['VERIFIED', 'REJECTED', 'NEEDS_FOLLOW_UP'];

export class ReviewInspectionDto {
  @IsIn(INSPECTION_DECISIONS)
  verification_status: string;

  // Required unless verifying
  @ValidateIf(
    (dto, value) =>
      dto.verification_status !== 'VERIFIED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  review_remarks?: string;
}
