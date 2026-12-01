
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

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
}
