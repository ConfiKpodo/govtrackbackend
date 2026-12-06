import type { Prisma } from '../generated/prisma/client.js';

// Secrets, and personal data the audit trail does not need
const EXCLUDED = [
  'password',
  'password_hash',
  'token',
  'secret',
  'phone',
  'citizen_name',
  'citizen_email',
];

// Keeps a record's own columns: dates and decimals become strings, and
// included relations are dropped
export function snapshot(record: object): Prisma.InputJsonObject {
  const plain: Record<string, unknown> = JSON.parse(
    JSON.stringify(record, (_, value) =>
      typeof value === 'bigint' ? value.toString() : value,
    ),
  );

  return Object.fromEntries(
    Object.entries(plain).filter(
      ([key, value]) =>
        !EXCLUDED.includes(key) &&
        (value === null || typeof value !== 'object'),
    ),
  ) as Prisma.InputJsonObject;
}
