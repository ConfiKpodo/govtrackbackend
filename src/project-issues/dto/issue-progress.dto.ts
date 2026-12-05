import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export const PROGRESS_STATUSES = ['IN_PROGRESS', 'ON_HOLD', 'RESOLVED'];

export class IssueProgressDto {
  @IsIn(PROGRESS_STATUSES)
  status: string;

  // Required when resolving, where it becomes the resolution notes
  @ValidateIf((dto, value) => dto.status === 'RESOLVED' || value !== undefined)
  @IsString()
  @IsNotEmpty()
  notes?: string;
}
