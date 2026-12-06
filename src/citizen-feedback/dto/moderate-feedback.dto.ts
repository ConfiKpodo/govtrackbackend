import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const MODERATION_STATUSES = [
  'UNDER_REVIEW',
  'RESPONDED',
  'RESOLVED',
  'REJECTED',
];

export class ModerateFeedbackDto {
  @IsIn(MODERATION_STATUSES)
  status: string;

  // The reply the sender can read. Required when responding
  @ValidateIf((dto, value) => dto.status === 'RESPONDED' || value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  response?: string;

  // Internal, kept only in the audit log. Required when rejecting
  @ValidateIf((dto, value) => dto.status === 'REJECTED' || value !== undefined)
  @IsString()
  @IsNotEmpty()
  note?: string;
}
