import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsUUID } from 'class-validator';
import { CreateProjectIssueDto } from './create-project-issue.dto.js';

export class UpdateProjectIssueDto extends PartialType(CreateProjectIssueDto, {
  skipNullProperties: false,
}) {
  // null unassigns the issue
  @IsOptional()
  @IsUUID()
  assigned_to?: string | null;
}
