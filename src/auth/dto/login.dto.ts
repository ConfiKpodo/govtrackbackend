import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  // No minimum length: password rules apply when a password is set
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  password: string;
}
