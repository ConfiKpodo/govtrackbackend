import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class RolesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // Get all roles
  async findAll() {
    return this.prisma.roles.findMany({
      orderBy: {
        created_at: 'desc',
      },
    });
  }

  // Get one role by ID
  async findOne(id: string) {
    return this.prisma.roles.findUnique({
      where: {
        id,
      },
    });
  }

  // Get one role with its permissions
  async findRoleWithPermissions(id: string) {
    return this.prisma.roles.findUnique({
      where: {
        id,
      },
      include: {
        role_permissions: {
          include: {
            permissions: true,
          },
        },
      },
    });
  }

  async assignPermission(roleId: string, permissionId: string) {
    const role = await this.prisma.roles.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    const permission = await this.prisma.permissions.findUnique({
      where: { id: permissionId },
    });

    if (!permission) {
      throw new NotFoundException('Permission not found');
    }

    const existing = await this.prisma.role_permissions.findUnique({
      where: {
        role_id_permission_id: {
          role_id: roleId,
          permission_id: permissionId,
        },
      },
    });

    if (existing) {
      throw new ConflictException('Permission already assigned to this role');
    }

    return this.audit.track(
      { action: 'ASSIGN', entity: 'role_permissions', id: roleId },
      (tx) =>
        tx.role_permissions.create({
          data: {
            role_id: roleId,
            permission_id: permissionId,
          },
          include: {
            permissions: true,
            roles: true,
          },
        }),
    );
  }

  async create(dto: CreateRoleDto) {
    const existingRole = await this.prisma.roles.findUnique({
      where: {
        name: dto.name,
      },
    });

    if (existingRole) {
      throw new ConflictException('Role already exists');
    }

    return this.audit.track({ action: 'CREATE', entity: 'roles' }, (tx) =>
      tx.roles.create({
        data: {
          name: dto.name,
          description: dto.description,
        },
      }),
    );
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.prisma.roles.findUnique({
      where: { id },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (dto.name && dto.name !== role.name) {
      const existingRole = await this.prisma.roles.findUnique({
        where: { name: dto.name },
      });

      if (existingRole) {
        throw new ConflictException('Role name already exists');
      }
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'roles', before: role },
      (tx) =>
        tx.roles.update({
          where: { id },
          data: {
            name: dto.name,
            description: dto.description,
          },
        }),
    );
  }

  // DELETE ROLE
  async remove(id: string) {
    const role = await this.prisma.roles.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Check whether users are assigned to this role
    const userAssignments = await this.prisma.user_roles.count({
      where: { role_id: id },
    });

    if (userAssignments > 0) {
      throw new ConflictException(
        'Cannot delete a role that is assigned to users',
      );
    }

    // Check whether the role has permissions
    const permissionAssignments = await this.prisma.role_permissions.count({
      where: { role_id: id },
    });

    if (permissionAssignments > 0) {
      throw new ConflictException(
        'Cannot delete a role that still has assigned permissions',
      );
    }

    return this.audit.track(
      { action: 'DELETE', entity: 'roles', before: role, after: null },
      (tx) =>
        tx.roles.delete({
          where: { id },
        }),
    );
  }

  // REMOVE PERMISSION FROM ROLE
  async removePermission(roleId: string, permissionId: string) {
    // Check whether the role-permission assignment exists
    const assignment = await this.prisma.role_permissions.findUnique({
      where: {
        role_id_permission_id: {
          role_id: roleId,
          permission_id: permissionId,
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException(
        'Permission assignment not found for this role',
      );
    }

    // Remove the assignment
    return this.audit.track(
      {
        action: 'UNASSIGN',
        entity: 'role_permissions',
        id: roleId,
        before: assignment,
        after: null,
      },
      (tx) =>
        tx.role_permissions.delete({
          where: {
            role_id_permission_id: {
              role_id: roleId,
              permission_id: permissionId,
            },
          },
        }),
    );
  }
}
