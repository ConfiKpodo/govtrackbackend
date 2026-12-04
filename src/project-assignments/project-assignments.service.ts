import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateProjectAssignmentDto } from './dto/create-project-assignment.dto.js';
import { AuditService } from '../audit/audit.service.js';

// Never return the whole user record: it includes the password hash
const ASSIGNEE = {
  users_project_assignments_user_idTousers: {
    select: { id: true, first_name: true, last_name: true, email: true },
  },
};

@Injectable()
export class ProjectAssignmentsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT ASSIGNMENTS, INCLUDING ENDED ONES
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.project_assignments.findMany({
      where: { project_id: projectId },
      orderBy: { assigned_at: 'desc' },
      include: ASSIGNEE,
    });
  }

  // ASSIGN USER TO PROJECT
  async create(
    userId: string,
    projectId: string,
    dto: CreateProjectAssignmentDto,
  ) {
    await this.access.ensureAccess(userId, projectId);

    const assignee = await this.prisma.users.findUnique({
      where: { id: dto.user_id },
      select: { is_active: true },
    });

    if (!assignee) {
      throw new NotFoundException('User not found');
    }

    if (!assignee.is_active) {
      throw new ConflictException('User is inactive');
    }

    const existing = await this.prisma.project_assignments.findFirst({
      where: {
        project_id: projectId,
        user_id: dto.user_id,
        assignment_role: dto.assignment_role,
        is_active: true,
      },
    });

    if (existing) {
      throw new ConflictException('User already has this assignment');
    }

    return this.audit.track(
      { action: 'ASSIGN', entity: 'project_assignments' },
      (tx) =>
        tx.project_assignments.create({
          data: {
            project_id: projectId,
            user_id: dto.user_id,
            assignment_role: dto.assignment_role,
            assigned_by: userId,
          },
          include: ASSIGNEE,
        }),
    );
  }

  // END ASSIGNMENT (the record is kept to preserve history)
  async remove(userId: string, projectId: string, assignmentId: string) {
    await this.access.ensureAccess(userId, projectId);

    const assignment = await this.prisma.project_assignments.findFirst({
      where: { id: assignmentId, project_id: projectId },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found for this project');
    }

    if (!assignment.is_active) {
      throw new ConflictException('Assignment has already ended');
    }

    return this.audit.track(
      { action: 'UNASSIGN', entity: 'project_assignments', before: assignment },
      (tx) =>
        tx.project_assignments.update({
          where: { id: assignmentId },
          data: { is_active: false },
          include: ASSIGNEE,
        }),
    );
  }
}
