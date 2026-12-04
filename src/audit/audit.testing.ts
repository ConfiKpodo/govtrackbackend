import type { AuditService } from './audit.service.js';

// For unit tests: runs the write against the fake client without recording it
export function fakeAudit(prisma: unknown) {
  return {
    track: (_: unknown, write: (tx: never) => unknown) =>
      write(prisma as never),
  } as unknown as AuditService;
}
