import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { ensureDateOrder, toDate } from '../common/utils/date.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateProgressReportDto } from './dto/create-progress-report.dto.js';
import { ReviewProgressReportDto } from './dto/review-progress-report.dto.js';

const ACTIONS: Record<string, string> = {
  APPROVED: 'APPROVE',
  REJECTED: 'REJECT',
  NEEDS_REVISION: 'REQUEST_REVISION',
};

@Injectable()
export class ProgressReportsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT REPORTS
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.progress_reports.findMany({
      where: { project_id: projectId },
      orderBy: [{ report_date: 'desc' }, { created_at: 'desc' }],
    });
  }

  // GET ONE REPORT
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const report = await this.prisma.progress_reports.findFirst({
      where: { id, project_id: projectId },
    });

    if (!report) {
      throw new NotFoundException('Report not found for this project');
    }

    return report;
  }

  // SUBMIT REPORT
  async create(
    userId: string,
    projectId: string,
    dto: CreateProgressReportDto,
  ) {
    await this.access.ensureAccess(userId, projectId);

    const periodStart = toDate(dto.reporting_period_start);
    const periodEnd = toDate(dto.reporting_period_end);
    ensureDateOrder(
      periodStart,
      periodEnd,
      'reporting_period_end cannot be before reporting_period_start',
    );

    return this.audit.track(
      { action: 'SUBMIT', entity: 'progress_reports' },
      (tx) =>
        tx.progress_reports.create({
          data: {
            project_id: projectId,
            submitted_by: userId,
            report_date: new Date(dto.report_date),
            reporting_period_start: periodStart,
            reporting_period_end: periodEnd,
            implementation_stage: dto.implementation_stage,
            reported_progress: dto.reported_progress,
            activities_completed: dto.activities_completed,
            activities_pending: dto.activities_pending,
            challenges: dto.challenges,
            recommendations: dto.recommendations,
          },
        }),
    );
  }

  // REVIEW REPORT
  async review(
    userId: string,
    projectId: string,
    id: string,
    dto: ReviewProgressReportDto,
  ) {
    const report = await this.findOne(userId, projectId, id);

    if (report.submitted_by === userId) {
      throw new ForbiddenException('You cannot review your own report');
    }

    const reviewed = 'This report has already been reviewed';

    if (report.review_status !== 'PENDING_REVIEW') {
      throw new ConflictException(reviewed);
    }

    try {
      return await this.audit.track(
        {
          action: ACTIONS[dto.review_status],
          entity: 'progress_reports',
          before: report,
        },
        (tx) =>
          tx.progress_reports.update({
            // The status condition stops two reviewers both deciding
            where: { id, review_status: 'PENDING_REVIEW' },
            data: {
              review_status: dto.review_status,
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
}
