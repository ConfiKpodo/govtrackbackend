import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export const REVIEW_DECISIONS = ['APPROVED', 'REJECTED', 'NEEDS_REVISION'];

export class ReviewProgressReportDto {
  @IsIn(REVIEW_DECISIONS)
  review_status: string;

  // Required unless approving
  @ValidateIf(
    (dto, value) => dto.review_status !== 'APPROVED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  review_remarks?: string;
}
