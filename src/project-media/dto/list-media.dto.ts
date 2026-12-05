import { IsOptional, IsUUID } from 'class-validator';

export class ListMediaDto {
  @IsOptional()
  @IsUUID()
  inspection_id?: string;
}
