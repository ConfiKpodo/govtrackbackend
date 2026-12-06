import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { ensureDateOrder, toDate } from '../common/utils/date.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateMilestoneDto } from './dto/create-milestone.dto.js';
import { UpdateMilestoneDto } from './dto/update-milestone.dto.js';

@Injectable()
export class MilestonesService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT MILESTONES
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.milestones.findMany({
      where: { project_id: projectId },
      orderBy: [{ due_date: 'asc' }, { created_at: 'asc' }],
    });
  }

  // GET ONE MILESTONE
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const milestone = await this.prisma.milestones.findFirst({
      where: { id, project_id: projectId },
    });

    if (!milestone) {
      throw new NotFoundException('Milestone not found for this project');
    }

    return milestone;
  }

  // OFFICIAL PROGRESS: only verified updates count, weighted by milestone
  async progress(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);
    return this.officialProgress(projectId);
  }

  // The calculation alone: callers must already have decided who may see it
  async officialProgress(projectId: string) {
    const milestones = await this.prisma.milestones.findMany({
      where: { project_id: projectId, status: { not: 'CANCELLED' } },
      orderBy: [{ due_date: 'asc' }, { created_at: 'asc' }],
      include: {
        milestone_updates: {
          where: { verification_status: 'VERIFIED' },
          // The most recently submitted of the verified updates
          orderBy: [{ submitted_at: 'desc' }, { id: 'desc' }],
          take: 1,
        },
      },
    });

    let totalWeight = new Prisma.Decimal(0);
    let weighted = new Prisma.Decimal(0);

    const breakdown = milestones.map((milestone) => {
      const update = milestone.milestone_updates[0];
      const percentage = update?.progress_percentage ?? new Prisma.Decimal(0);

      totalWeight = totalWeight.plus(milestone.weight);
      weighted = weighted.plus(percentage.times(milestone.weight));

      return {
        id: milestone.id,
        title: milestone.title,
        status: milestone.status,
        weight: milestone.weight.toNumber(),
        verified_progress: percentage.toNumber(),
        verified_update_id: update?.id ?? null,
      };
    });

    return {
      // Always out of 100, so an incomplete plan cannot overstate progress
      progress: weighted.dividedBy(100).toDecimalPlaces(2).toNumber(),
      total_weight: totalWeight.toNumber(),
      plan_complete: totalWeight.equals(100),
      milestones: breakdown,
    };
  }

  // CREATE MILESTONE
  async create(userId: string, projectId: string, dto: CreateMilestoneDto) {
    await this.access.ensureAccess(userId, projectId);

    const startDate = toDate(dto.start_date);
    const dueDate = toDate(dto.due_date);
    ensureDateOrder(startDate, dueDate, 'due_date cannot be before start_date');

    return this.audit.track(
      { action: 'CREATE', entity: 'milestones' },
      async (tx) => {
        if (dto.status !== 'CANCELLED') {
          await this.ensureWeightFits(tx, projectId, dto.weight);
        }

        return tx.milestones.create({
          data: {
            project_id: projectId,
            title: dto.title,
            description: dto.description,
            weight: dto.weight,
            start_date: startDate,
            due_date: dueDate,
            status: dto.status,
            completed_at: dto.status === 'COMPLETED' ? new Date() : undefined,
          },
        });
      },
    );
  }

  // UPDATE MILESTONE
  async update(
    userId: string,
    projectId: string,
    id: string,
    dto: UpdateMilestoneDto,
  ) {
    const milestone = await this.findOne(userId, projectId, id);

    const startDate = toDate(dto.start_date);
    const dueDate = toDate(dto.due_date);
    ensureDateOrder(
      startDate === undefined ? milestone.start_date : startDate,
      dueDate === undefined ? milestone.due_date : dueDate,
      'due_date cannot be before start_date',
    );

    const status = dto.status ?? milestone.status;
    const weight = dto.weight ?? milestone.weight.toNumber();
    // Only recheck when this change could add to the counted total
    const addsWeight =
      status !== 'CANCELLED' &&
      (milestone.status === 'CANCELLED' ||
        new Prisma.Decimal(weight).greaterThan(milestone.weight));

    let completedAt: Date | null | undefined;
    if (status !== milestone.status) {
      completedAt = status === 'COMPLETED' ? new Date() : null;
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'milestones', before: milestone },
      async (tx) => {
        if (addsWeight) {
          await this.ensureWeightFits(tx, projectId, weight, id);
        }

        return tx.milestones.update({
          where: { id },
          data: {
            title: dto.title,
            description: dto.description,
            weight: dto.weight,
            start_date: startDate,
            due_date: dueDate,
            status: dto.status,
            completed_at: completedAt,
            updated_at: new Date(),
          },
        });
      },
    );
  }

  // Weights of a project's milestones may never exceed 100%
  private async ensureWeightFits(
    tx: Prisma.TransactionClient,
    projectId: string,
    weight: number,
    excludeId?: string,
  ) {
    // Locks the project row so concurrent changes cannot both pass the check
    await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;

    const others = await tx.milestones.aggregate({
      where: {
        project_id: projectId,
        status: { not: 'CANCELLED' },
        id: excludeId ? { not: excludeId } : undefined,
      },
      _sum: { weight: true },
    });

    const total = new Prisma.Decimal(others._sum.weight ?? 0).plus(weight);

    if (total.greaterThan(100)) {
      throw new ConflictException(
        `Milestone weights would total ${total}%, above 100%`,
      );
    }
  }
}
