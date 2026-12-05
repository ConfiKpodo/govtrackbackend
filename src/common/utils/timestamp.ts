import { BadRequestException } from '@nestjs/common';

// Allows for field devices whose clocks run slightly fast
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export function toPastTimestamp(value: string | undefined, field: string) {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);

  if (date.getTime() > Date.now() + CLOCK_SKEW_MS) {
    throw new BadRequestException(`${field} cannot be in the future`);
  }

  return date;
}
