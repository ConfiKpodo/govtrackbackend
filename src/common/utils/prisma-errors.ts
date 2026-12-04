import { Prisma } from '../../generated/prisma/client.js';

// An update or delete whose conditions matched no row
export function isRecordNotFound(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}
