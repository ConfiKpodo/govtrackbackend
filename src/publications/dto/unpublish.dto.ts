import { IsNotEmpty, IsString } from 'class-validator';

export class UnpublishDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
