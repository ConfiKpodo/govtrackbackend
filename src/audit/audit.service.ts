import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { auditContext } from './audit-context.js';
import { snapshot } from './snapshot.js';

export interface AuditEntry {
  action: string;
  entity: string;
  // Defaults to the id of the written record
  id?: string;
  before?: object;
  // Defaults to the written record; null records no new values
  after?: object | null;
  // Extra details with no column of their own, stored with the new values
  note?: Record<string, string>;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  // Runs a write and records it in one transaction, so that neither can
  // succeed without the other
  async track<T extends object>(
    entry: AuditEntry,
    write: (tx: Prisma.TransactionClient) => PromiseLike<T>,
  ): Promise<T> {
    const context = auditContext.getStore();

    return this.prisma.$transaction(async (tx) => {
      const result = await write(tx);
      const after = entry.after === undefined ? result : entry.after;
      const id = entry.id ?? (result as { id?: string }).id;

      await tx.audit_logs.create({
        data: {
          user_id: context?.userId,
          action: entry.action,
          entity_type: entry.entity,
          entity_id: id,
          old_values: entry.before ? snapshot(entry.before) : undefined,
          new_values:
            after || entry.note
              ? { ...(after ? snapshot(after) : {}), ...entry.note }
              : undefined,
          ip_address: context?.ipAddress,
          user_agent: context?.userAgent,
        },
      });

      return result;
    });
  }
}
