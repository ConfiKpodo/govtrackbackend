import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreatePublicationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  // Required before the publication can be submitted for review
  @IsOptional()
  @IsString()
  public_summary?: string | null;

  @IsOptional()
  @IsString()
  public_description?: string | null;
}
