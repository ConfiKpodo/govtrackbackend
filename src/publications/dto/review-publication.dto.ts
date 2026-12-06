import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export const PUBLICATION_DECISIONS = ['APPROVED', 'REJECTED', 'NEEDS_REVISION'];

export class ReviewPublicationDto {
  @IsIn(PUBLICATION_DECISIONS)
  decision: string;

  // Required unless approving
  @ValidateIf(
    (dto, value) => dto.decision !== 'APPROVED' || value !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  comments?: string;
}
