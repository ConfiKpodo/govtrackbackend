import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const FEEDBACK_CATEGORIES = [
  'GENERAL',
  'PROGRESS',
  'QUALITY',
  'FINANCIAL',
  'CONTRACTOR',
  'DELAY',
  'OTHER',
];

const trim = Transform(({ value }) =>
  typeof value === 'string' ? value.trim() : value,
);

export class SubmitFeedbackDto {
  @trim
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  subject: string;

  @trim
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message: string;

  @IsOptional()
  @IsIn(FEEDBACK_CATEGORIES)
  feedback_category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  citizen_name?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  citizen_email?: string;

  // Nothing identifying the sender is stored
  @IsOptional()
  @IsBoolean()
  is_anonymous?: boolean;
}
