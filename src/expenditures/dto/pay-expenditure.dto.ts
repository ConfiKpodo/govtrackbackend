import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class PayExpenditureDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  payment_reference: string;
}
