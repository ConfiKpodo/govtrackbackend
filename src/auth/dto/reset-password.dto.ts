import {
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  /** The token from the link in the password reset email */
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  token: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  new_password: string;
}
