import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateContractorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  company_name: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  registration_number?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  contact_email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  contact_phone?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
