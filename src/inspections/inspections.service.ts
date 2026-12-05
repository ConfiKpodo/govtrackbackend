import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { toPastTimestamp } from '../common/utils/timestamp.js';
import { userHasPermission } from '../common/utils/user-permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateInspectionDto } from './dto/create-inspection.dto.js';
import { ReviewInspectionDto } from './dto/review-inspection.dto.js';
import { UpdateInspectionDto } from './dto/update-inspection.dto.js';
import { UNREVIEWED } from './unreviewed.js';

const ACTIONS: Record<string, string> = {
  VERIFIED: 'VERIFY',
  REJECTED: 'REJECT',
  NEEDS_FOLLOW_UP: 'REQUEST_FOLLOW_UP',
};

@Injectable()
export class InspectionsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT INSPECTIONS
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.inspections.findMany({
      where: { project_id: projectId },
      orderBy: [{ inspection_date: 'desc' }, { created_at: 'desc' }],
    });
  }

  // GET ONE INSPECTION
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const inspection = await this.prisma.inspections.findFirst({
      where: { id, project_id: projectId },
    });

    if (!inspection) {
      throw new NotFoundException('Inspection not found for this project');
    }

    return inspection;
  }

  // RECORD INSPECTION
  async create(userId: string, projectId: string, dto: CreateInspectionDto) {
    await this.access.ensureAccess(userId, projectId);

    const inspectionDate = toPastTimestamp(
      dto.inspection_date,
      'inspection_date',
    );

    return this.audit.track({ action: 'SUBMIT', entity: 'inspections' }, (tx) =>
      tx.inspections.create({
        data: {
          project_id: projectId,
          inspector_id: userId,
          inspection_date: inspectionDate,
          inspection_type: dto.inspection_type,
          findings: dto.findings,
          quality_assessment: dto.quality_assessment,
          recommendations: dto.recommendations,
          latitude: dto.latitude,
          longitude: dto.longitude,
        },
      }),
    );
  }

  // REVIEW INSPECTION
  async review(
    userId: string,
    projectId: string,
    id: string,
    dto: ReviewInspectionDto,
  ) {
    const inspection = await this.findOne(userId, projectId, id);

    if (inspection.inspector_id === userId) {
      throw new ForbiddenException('You cannot review your own inspection');
    }

    if (await this.hasChanged(userId, id)) {
      throw new ForbiddenException(
        'You cannot review an inspection whose record or files you have changed',
      );
    }

    // A follow-up is recorded as a new inspection, keeping this decision
    const reviewed = 'This inspection has already been reviewed';

    if (inspection.verification_status !== 'PENDING') {
      throw new ConflictException(reviewed);
    }

    try {
      return await this.audit.track(
        {
          action: ACTIONS[dto.verification_status],
          entity: 'inspections',
          before: inspection,
        },
        (tx) =>
          tx.inspections.update({
            // The status condition stops two reviewers both deciding
            where: { id, verification_status: 'PENDING' },
            data: {
              verification_status: dto.verification_status,
              review_remarks: dto.review_remarks,
              reviewed_by: userId,
              reviewed_at: new Date(),
            },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(reviewed);
      }

      throw error;
    }
  }

  // EDIT INSPECTION
  async update(
    userId: string,
    projectId: string,
    id: string,
    dto: UpdateInspectionDto,
  ) {
    const inspection = await this.findOne(userId, projectId, id);

    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('There is nothing to change');
    }

    await this.ensureEditable(userId, inspection);

    const inspectionDate = toPastTimestamp(
      dto.inspection_date,
      'inspection_date',
    );

    try {
      return await this.audit.track(
        { action: 'UPDATE', entity: 'inspections', before: inspection },
        (tx) =>
          tx.inspections.update({
            // Rejects the edit if the inspection was reviewed meanwhile
            where: { id, verification_status: inspection.verification_status },
            data: {
              inspection_date: inspectionDate,
              inspection_type: dto.inspection_type ?? undefined,
              findings: dto.findings,
              quality_assessment: dto.quality_assessment,
              recommendations: dto.recommendations,
              latitude: dto.latitude,
              longitude: dto.longitude,
              ...UNREVIEWED,
            },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(
          'The inspection was changed by someone else; reload and try again',
        );
      }

      throw error;
    }
  }

  // DELETE INSPECTION
  async remove(userId: string, projectId: string, id: string) {
    const inspection = await this.findOne(userId, projectId, id);

    const files = await this.prisma.project_media.count({
      where: { inspection_id: id },
    });

    if (files > 0) {
      throw new ConflictException(
        'Delete the files attached to this inspection first',
      );
    }

    return this.audit.track(
      {
        action: 'DELETE',
        entity: 'inspections',
        before: inspection,
        after: null,
      },
      (tx) => tx.inspections.delete({ where: { id } }),
    );
  }

  // Whether the user has ever edited this inspection, or edited or deleted one
  // of its files. The audit log is the only record of who did
  private async hasChanged(userId: string, inspectionId: string) {
    const changes = await this.prisma.audit_logs.count({
      where: {
        user_id: userId,
        OR: [
          {
            entity_type: 'inspections',
            entity_id: inspectionId,
            action: 'UPDATE',
          },
          {
            entity_type: 'project_media',
            action: { in: ['UPDATE', 'DELETE'] },
            old_values: { path: ['inspection_id'], equals: inspectionId },
          },
        ],
      },
    });

    return changes > 0;
  }

  // The inspector may correct their inspection until it is verified; users with
  // inspections.update may change any
  private async ensureEditable(
    userId: string,
    inspection: { inspector_id: string; verification_status: string },
  ) {
    const own = inspection.inspector_id === userId;

    if (own && inspection.verification_status !== 'VERIFIED') {
      return;
    }

    if (!(await userHasPermission(this.prisma, userId, 'inspections.update'))) {
      throw new ForbiddenException(
        own
          ? 'Changing a verified inspection requires inspections.update'
          : 'Only the inspector, or a user with inspections.update, can edit this inspection',
      );
    }
  }
}
