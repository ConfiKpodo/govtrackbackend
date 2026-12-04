import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FindAuditLogsDto } from './dto/find-audit-logs.dto.js';

@Injectable()
export class AuditLogsService {
  constructor(private prisma: PrismaService) {}

  // SEARCH AUDIT LOGS
  async findAll(query: FindAuditLogsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Prisma.audit_logsWhereInput = {
      user_id: query.user_id,
      action: query.action,
      entity_type: query.entity_type,
      entity_id: query.entity_id,
      created_at: {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      },
    };

    const [data, total] = await Promise.all([
      this.prisma.audit_logs.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          users: {
            select: { id: true, first_name: true, last_name: true },
          },
        },
      }),
      this.prisma.audit_logs.count({ where }),
    ]);

    return { data, total, page, limit };
  }
}
