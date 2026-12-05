import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export const CLOSURE_DECISIONS = ['CLOSED', 'REOPENED'];

export class IssueClosureDto {
  @IsIn(CLOSURE_DECISIONS)
  decision: string;

  // Required when reopening
  @ValidateIf(
    (dto, value) => dto.decision === 'REOPENED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  reason?: string;
}
