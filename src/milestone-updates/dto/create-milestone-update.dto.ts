import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateMilestoneUpdateDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  progress_percentage: number;

  @IsOptional()
  @IsString()
  remarks?: string;
}
