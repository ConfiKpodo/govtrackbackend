import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateProjectAssignmentDto {
  @IsUUID()
  user_id: string;

  // Free text in the database; normalised so that "Project Manager" and
  // "project_manager" are not treated as different responsibilities
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase().replace(/\s+/g, '_')
      : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  assignment_role: string;
}
