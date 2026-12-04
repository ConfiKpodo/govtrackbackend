import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePermissionDto } from './dto/create-permission.dto.js';
import { UpdatePermissionDto } from './dto/update-permission.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class PermissionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL PERMISSIONS
  async findAll() {
    return this.prisma.permissions.findMany({
      orderBy: {
        created_at: 'desc',
      },
    });
  }

  // GET ONE PERMISSION
  async findOne(id: string) {
    const permission = await this.prisma.permissions.findUnique({
      where: { id },
    });

    if (!permission) {
      throw new NotFoundException('Permission not found');
    }

    return permission;
  }

  // GET PERMISSION WITH ASSOCIATED ROLES
  async findPermissionWithRoles(id: string) {
    return this.prisma.permissions.findUnique({
      where: { id },
      include: {
        role_permissions: {
          include: {
            roles: true,
          },
        },
      },
    });
  }

  async create(dto: CreatePermissionDto) {
    const existingPermission = await this.prisma.permissions.findUnique({
      where: {
        name: dto.name,
      },
    });

    if (existingPermission) {
      throw new ConflictException('Permission already exists');
    }

    return this.audit.track({ action: 'CREATE', entity: 'permissions' }, (tx) =>
      tx.permissions.create({
        data: {
          name: dto.name,
          description: dto.description,
        },
      }),
    );
  }

  // UPDATE PERMISSION
  async update(id: string, dto: UpdatePermissionDto) {
    const permission = await this.findOne(id);

    if (dto.name && dto.name !== permission.name) {
      const existingPermission = await this.prisma.permissions.findUnique({
        where: { name: dto.name },
      });

      if (existingPermission) {
        throw new ConflictException('Permission name already exists');
      }
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'permissions', before: permission },
      (tx) =>
        tx.permissions.update({
          where: { id },
          data: {
            name: dto.name,
            description: dto.description,
          },
        }),
    );
  }

  // DELETE PERMISSION
  async remove(id: string) {
    const permission = await this.findOne(id);

    // The database would cascade the delete and silently strip the permission
    // from roles, so require it to be unassigned first
    const roleAssignments = await this.prisma.role_permissions.count({
      where: { permission_id: id },
    });

    if (roleAssignments > 0) {
      throw new ConflictException(
        'Cannot delete a permission that is assigned to roles',
      );
    }

    return this.audit.track(
      {
        action: 'DELETE',
        entity: 'permissions',
        before: permission,
        after: null,
      },
      (tx) =>
        tx.permissions.delete({
          where: { id },
        }),
    );
  }
}
