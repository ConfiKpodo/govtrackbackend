import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const ACCESS_ALL_PROJECTS = 'projects.access_all';
export const ACCESS_MINISTRY_PROJECTS = 'projects.access_ministry';

// Decides which projects a user can reach. Route permissions say what a user
// may do; this says which projects they may do it to.
@Injectable()
export class ProjectAccessService {
  constructor(private prisma: PrismaService) {}

  // Prisma filter matching every project the user can reach
  async scope(userId: string): Promise<Prisma.projectsWhereInput> {
    const permissions = await this.accessPermissions(userId);

    if (permissions.has(ACCESS_ALL_PROJECTS)) {
      return {};
    }

    const reachable: Prisma.projectsWhereInput[] = [
      { created_by: userId },
      { project_assignments: { some: { user_id: userId, is_active: true } } },
    ];

    if (permissions.has(ACCESS_MINISTRY_PROJECTS)) {
      const ministryId = await this.ministryOf(userId);

      if (ministryId) {
        reachable.push({ ministry_id: ministryId });
      }
    }

    return { OR: reachable };
  }

  // Responds "not found" so that hidden projects are not revealed
  async ensureAccess(userId: string, projectId: string) {
    const project = await this.prisma.projects.findFirst({
      where: { AND: [{ id: projectId }, await this.scope(userId)] },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  // Without access to all projects, users can only register or move projects
  // within their own ministry
  async canUseMinistry(userId: string, ministryId: string) {
    const permissions = await this.accessPermissions(userId);

    return (
      permissions.has(ACCESS_ALL_PROJECTS) ||
      (await this.ministryOf(userId)) === ministryId
    );
  }

  private async accessPermissions(userId: string) {
    const rows = await this.prisma.permissions.findMany({
      where: {
        name: { in: [ACCESS_ALL_PROJECTS, ACCESS_MINISTRY_PROJECTS] },
        role_permissions: {
          some: { roles: { user_roles: { some: { user_id: userId } } } },
        },
      },
      select: { name: true },
    });

    return new Set(rows.map((row) => row.name));
  }

  private async ministryOf(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { ministry_id: true },
    });

    return user?.ministry_id ?? null;
  }
}
