import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateMinistryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  @IsOptional()
  @IsString()
  description?: string;
}
