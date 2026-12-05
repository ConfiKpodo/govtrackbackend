import { applyDecorators } from '@nestjs/common';
import { Matches } from 'class-validator';
import { Prisma } from '../../generated/prisma/client.js';

// Money arrives as a string, so that it never passes through floating point.
// Fits NUMERIC(18,2).
export function IsMoney({ allowZero = false } = {}) {
  const nonZero = allowZero ? '' : '(?!0+(\\.0+)?$)';

  return applyDecorators(
    Matches(new RegExp(`^${nonZero}\\d{1,16}(\\.\\d{1,2})?$`), {
      message: `$property must be ${
        allowZero ? 'a' : 'a positive'
      } string such as "1500000.00" with at most 2 decimal places`,
    }),
  );
}

export function toMoney(value: Prisma.Decimal | null | undefined) {
  return new Prisma.Decimal(value ?? 0);
}
