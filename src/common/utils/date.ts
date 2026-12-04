import { BadRequestException } from '@nestjs/common';

// Converts a YYYY-MM-DD string, keeping undefined (unchanged) and null (clear)
export function toDate(value: string | null | undefined) {
  return value ? new Date(value) : value === null ? null : undefined;
}

export function ensureDateOrder(
  start: Date | null | undefined,
  end: Date | null | undefined,
  message: string,
) {
  if (start && end && end < start) {
    throw new BadRequestException(message);
  }
}
