import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { MilestonesService } from '../milestones/milestones.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMilestoneUpdateDto } from './dto/create-milestone-update.dto.js';
import { VerifyMilestoneUpdateDto } from './dto/verify-milestone-update.dto.js';

@Injectable()
export class MilestoneUpdatesService {
  constructor(
    private prisma: PrismaService,
    private milestones: MilestonesService,
    private audit: AuditService,
  ) {}

  // GET MILESTONE UPDATE HISTORY
  async findAll(userId: string, projectId: string, milestoneId: string) {
    await this.milestones.findOne(userId, projectId, milestoneId);

    return this.prisma.milestone_updates.findMany({
      where: { milestone_id: milestoneId },
      orderBy: { submitted_at: 'desc' },
    });
  }

  // SUBMIT UPDATE (counts towards progress only once verified)
  async create(
    userId: string,
    projectId: string,
    milestoneId: string,
    dto: CreateMilestoneUpdateDto,
  ) {
    const milestone = await this.milestones.findOne(
      userId,
      projectId,
      milestoneId,
    );

    if (milestone.status === 'CANCELLED') {
      throw new ConflictException('Milestone is cancelled');
    }

    return this.audit.track(
      { action: 'SUBMIT', entity: 'milestone_updates' },
      (tx) =>
        tx.milestone_updates.create({
          data: {
            milestone_id: milestoneId,
            progress_percentage: dto.progress_percentage,
            remarks: dto.remarks,
            submitted_by: userId,
          },
        }),
    );
  }

  // VERIFY OR REJECT UPDATE
  async verify(
    userId: string,
    projectId: string,
    milestoneId: string,
    id: string,
    dto: VerifyMilestoneUpdateDto,
  ) {
    await this.milestones.findOne(userId, projectId, milestoneId);

    const update = await this.prisma.milestone_updates.findFirst({
      where: { id, milestone_id: milestoneId },
    });

    if (!update) {
      throw new NotFoundException('Update not found for this milestone');
    }

    if (update.submitted_by === userId) {
      throw new ForbiddenException('You cannot verify your own submission');
    }

    const decided = 'This update has already been verified or rejected';

    if (update.verification_status !== 'PENDING') {
      throw new ConflictException(decided);
    }

    try {
      return await this.audit.track(
        {
          action: dto.verification_status === 'VERIFIED' ? 'VERIFY' : 'REJECT',
          entity: 'milestone_updates',
          before: update,
        },
        (tx) =>
          tx.milestone_updates.update({
            // The status condition stops two reviewers both deciding
            where: { id, verification_status: 'PENDING' },
            data: {
              verification_status: dto.verification_status,
              verification_remarks: dto.verification_remarks,
              verified_by: userId,
              verified_at: new Date(),
            },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(decided);
      }

      throw error;
    }
  }
}
