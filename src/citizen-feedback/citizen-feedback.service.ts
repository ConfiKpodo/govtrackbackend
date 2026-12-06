import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditService } from '../audit/audit.service.js';
import { RECORD_CHANGED } from '../common/events/record-changed.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { FindFeedbackDto } from './dto/find-feedback.dto.js';
import { ModerateFeedbackDto } from './dto/moderate-feedback.dto.js';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto.js';

// The statuses each status may move to
const NEXT: Record<string, string[]> = {
  NEW: ['UNDER_REVIEW', 'RESPONDED', 'RESOLVED', 'REJECTED'],
  UNDER_REVIEW: ['RESPONDED', 'RESOLVED', 'REJECTED'],
  RESPONDED: ['RESPONDED', 'RESOLVED', 'UNDER_REVIEW'],
  RESOLVED: ['UNDER_REVIEW'],
  REJECTED: ['UNDER_REVIEW'],
};

const ACTIONS: Record<string, string> = {
  UNDER_REVIEW: 'REVIEW',
  RESPONDED: 'RESPOND',
  RESOLVED: 'RESOLVE',
  REJECTED: 'REJECT',
};

@Injectable()
export class CitizenFeedbackService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
    private events: EventEmitter2,
  ) {}

  // SUBMIT FEEDBACK ON A PUBLISHED PROJECT
  async submit(
    projectId: string,
    dto: SubmitFeedbackDto,
    userId: string | undefined,
  ) {
    const publication = await this.prisma.publications.findFirst({
      where: { project_id: projectId, publication_status: 'PUBLISHED' },
      select: { id: true },
    });

    if (!publication) {
      throw new NotFoundException('Project not found');
    }

    const anonymous = dto.is_anonymous ?? false;

    // Deliberately not audited: the audit log would record the sender's
    // account and IP address, even for anonymous feedback
    const feedback = await this.prisma.citizen_feedback.create({
      data: {
        project_id: projectId,
        subject: dto.subject,
        message: dto.message,
        feedback_category: dto.feedback_category,
        is_anonymous: anonymous,
        submitted_by: anonymous ? null : userId,
        citizen_name: anonymous ? null : dto.citizen_name,
        citizen_email: anonymous ? null : dto.citizen_email,
      },
    });

    this.events.emit(RECORD_CHANGED, {
      action: 'SUBMIT',
      entity: 'citizen_feedback',
      record: { id: feedback.id, project_id: projectId },
      actorId: userId,
    });

    return {
      id: feedback.id,
      status: feedback.status,
      created_at: feedback.created_at,
    };
  }

  // WHAT I HAVE SENT, WITH ANY REPLIES
  findMine(userId: string) {
    return this.prisma.citizen_feedback.findMany({
      where: { submitted_by: userId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        project_id: true,
        subject: true,
        message: true,
        feedback_category: true,
        status: true,
        response: true,
        created_at: true,
      },
    });
  }

  // GET A PROJECT'S FEEDBACK (staff)
  async findAll(userId: string, projectId: string, query: FindFeedbackDto) {
    await this.access.ensureAccess(userId, projectId);

    const where = {
      project_id: projectId,
      status: query.status,
      feedback_category: query.feedback_category,
    };

    const [data, total] = await Promise.all([
      this.prisma.citizen_feedback.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.citizen_feedback.count({ where }),
    ]);

    return { data, total, page: query.page, limit: query.limit };
  }

  // GET ONE
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const feedback = await this.prisma.citizen_feedback.findFirst({
      where: { id, project_id: projectId },
    });

    if (!feedback) {
      throw new NotFoundException('Feedback not found for this project');
    }

    return feedback;
  }

  // MODERATE, RESPOND OR RESOLVE
  async moderate(
    userId: string,
    projectId: string,
    id: string,
    dto: ModerateFeedbackDto,
  ) {
    const feedback = await this.findOne(userId, projectId, id);

    if (!NEXT[feedback.status]?.includes(dto.status)) {
      throw new ConflictException(
        `Feedback that is ${feedback.status} cannot be moved to ${dto.status}`,
      );
    }

    try {
      return await this.audit.track(
        {
          action: ACTIONS[dto.status],
          entity: 'citizen_feedback',
          before: feedback,
          note: dto.note ? { note: dto.note } : undefined,
        },
        (tx) =>
          tx.citizen_feedback.update({
            where: { id, status: feedback.status },
            data: {
              status: dto.status,
              response: dto.response,
              reviewed_by: userId,
              reviewed_at: new Date(),
              updated_at: new Date(),
            },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(
          'The feedback was changed by someone else; reload and try again',
        );
      }

      throw error;
    }
  }
}
