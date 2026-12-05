import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { toDate } from '../common/utils/date.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import type { Prisma, project_issues } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateProjectIssueDto } from './dto/create-project-issue.dto.js';
import { IssueClosureDto } from './dto/issue-closure.dto.js';
import { IssueProgressDto } from './dto/issue-progress.dto.js';
import { UpdateProjectIssueDto } from './dto/update-project-issue.dto.js';

const UNRESOLVED = ['OPEN', 'IN_PROGRESS', 'ON_HOLD'];

const PROGRESS_ACTIONS: Record<string, string> = {
  IN_PROGRESS: 'START',
  ON_HOLD: 'HOLD',
  RESOLVED: 'RESOLVE',
};

@Injectable()
export class ProjectIssuesService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT ISSUES
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.project_issues.findMany({
      where: { project_id: projectId },
      orderBy: { reported_at: 'desc' },
    });
  }

  // GET ONE ISSUE
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const issue = await this.prisma.project_issues.findFirst({
      where: { id, project_id: projectId },
    });

    if (!issue) {
      throw new NotFoundException('Issue not found for this project');
    }

    return issue;
  }

  // REPORT ISSUE
  async create(userId: string, projectId: string, dto: CreateProjectIssueDto) {
    await this.access.ensureAccess(userId, projectId);

    return this.audit.track(
      { action: 'REPORT', entity: 'project_issues' },
      (tx) =>
        tx.project_issues.create({
          data: {
            project_id: projectId,
            reported_by: userId,
            title: dto.title,
            description: dto.description,
            issue_category: dto.issue_category,
            severity: dto.severity,
            target_resolution_date: toDate(dto.target_resolution_date),
          },
        }),
    );
  }

  // EDIT AND ASSIGN ISSUE
  async update(
    userId: string,
    projectId: string,
    id: string,
    dto: UpdateProjectIssueDto,
  ) {
    const issue = await this.findOne(userId, projectId, id);

    if (!UNRESOLVED.includes(issue.status)) {
      throw new ConflictException('Reopen the issue before changing it');
    }

    if (dto.assigned_to && dto.assigned_to !== issue.assigned_to) {
      await this.ensureAssignable(dto.assigned_to, projectId);
    }

    return this.change('UPDATE', issue, {
      title: dto.title,
      description: dto.description,
      issue_category: dto.issue_category,
      severity: dto.severity,
      target_resolution_date: toDate(dto.target_resolution_date),
      assigned_to: dto.assigned_to,
    });
  }

  // WORK ON ISSUE
  async progress(
    userId: string,
    projectId: string,
    id: string,
    dto: IssueProgressDto,
  ) {
    const issue = await this.findOne(userId, projectId, id);

    if (issue.assigned_to !== userId) {
      throw new ForbiddenException('Only the assignee can progress this issue');
    }

    if (!UNRESOLVED.includes(issue.status) || issue.status === dto.status) {
      throw new ConflictException(
        `An issue that is ${issue.status} cannot be moved to ${dto.status}`,
      );
    }

    const resolution =
      dto.status === 'RESOLVED'
        ? {
            resolution_notes: dto.notes,
            resolved_by: userId,
            resolved_at: new Date(),
          }
        : {};

    return this.change(
      PROGRESS_ACTIONS[dto.status],
      issue,
      { status: dto.status, ...resolution },
      dto.status === 'RESOLVED' ? undefined : dto.notes,
    );
  }

  // CLOSE OR REOPEN A RESOLVED ISSUE
  async closure(
    userId: string,
    projectId: string,
    id: string,
    dto: IssueClosureDto,
  ) {
    const issue = await this.findOne(userId, projectId, id);

    if (dto.decision === 'CLOSED') {
      if (issue.status !== 'RESOLVED') {
        throw new ConflictException('Only resolved issues can be closed');
      }

      if (issue.resolved_by === userId) {
        throw new ForbiddenException('You cannot close an issue you resolved');
      }

      return this.change('CLOSE', issue, { status: 'CLOSED' }, dto.reason);
    }

    if (issue.status !== 'RESOLVED' && issue.status !== 'CLOSED') {
      throw new ConflictException(
        'Only resolved or closed issues can be reopened',
      );
    }

    // The earlier resolution remains in the audit log
    return this.change(
      'REOPEN',
      issue,
      {
        status: 'OPEN',
        resolution_notes: null,
        resolved_by: null,
        resolved_at: null,
      },
      dto.reason,
    );
  }

  // The assignee must be able to see the project to work on its issues
  private async ensureAssignable(assigneeId: string, projectId: string) {
    const assignee = await this.prisma.users.findUnique({
      where: { id: assigneeId },
      select: { is_active: true },
    });

    if (!assignee?.is_active) {
      throw new BadRequestException('Assignee is not an active user');
    }

    try {
      await this.access.ensureAccess(assigneeId, projectId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException(
          'Assignee does not have access to this project',
        );
      }

      throw error;
    }
  }

  private async change(
    action: string,
    issue: project_issues,
    data: Prisma.project_issuesUncheckedUpdateInput,
    note?: string,
  ) {
    try {
      return await this.audit.track(
        {
          action,
          entity: 'project_issues',
          before: issue,
          note: note ? { reason: note } : undefined,
        },
        (tx) =>
          tx.project_issues.update({
            // Rejects the change if someone else moved or reassigned the issue
            where: {
              id: issue.id,
              status: issue.status,
              assigned_to: issue.assigned_to,
            },
            data: { ...data, updated_at: new Date() },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(
          'The issue was changed by someone else; reload and try again',
        );
      }

      throw error;
    }
  }
}
