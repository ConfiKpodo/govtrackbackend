import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

import * as bcrypt from 'bcrypt';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL USERS
  async findAll() {
    return this.prisma.users.findMany({
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone: true,
        ministry_id: true,
        agency_id: true,
        is_active: true,
        created_at: true,
      },
    });
  }

  // GET USER BY ID
  async findOne(id: string) {
    const user = await this.prisma.users.findUnique({
      where: { id },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone: true,
        ministry_id: true,
        agency_id: true,
        is_active: true,
        created_at: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  // CREATE USER
  async create(dto: CreateUserDto) {
    const existingUser = await this.prisma.users.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    await this.ensureAffiliation(
      { ministry_id: dto.ministry_id, agency_id: dto.agency_id },
      {},
    );

    const password_hash = await bcrypt.hash(dto.password, 12);

    return this.audit.track({ action: 'CREATE', entity: 'users' }, (tx) =>
      tx.users.create({
        data: {
          first_name: dto.first_name,
          last_name: dto.last_name,
          email: dto.email,
          password_hash,
          phone: dto.phone,
          ministry_id: dto.ministry_id,
          agency_id: dto.agency_id,
        },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          phone: true,
          ministry_id: true,
          agency_id: true,
          is_active: true,
        },
      }),
    );
  }

  // UPDATE USER
  async update(id: string, dto: UpdateUserDto, actorId: string) {
    const user = await this.findOne(id);

    if (dto.is_active === false) {
      this.ensureNotSelf(id, actorId);
    }

    await this.ensureAffiliation(
      {
        ministry_id:
          dto.ministry_id === undefined ? user.ministry_id : dto.ministry_id,
        agency_id: dto.agency_id === undefined ? user.agency_id : dto.agency_id,
      },
      user,
    );

    const data: any = {
      first_name: dto.first_name,
      last_name: dto.last_name,
      email: dto.email,
      phone: dto.phone,
      ministry_id: dto.ministry_id,
      agency_id: dto.agency_id,
      is_active: dto.is_active,
      updated_at: new Date(),
    };

    if (dto.password) {
      data.password_hash = await bcrypt.hash(dto.password, 12);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'users', before: user },
      (tx) =>
        tx.users.update({
          where: { id },
          data,
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
            ministry_id: true,
            agency_id: true,
            is_active: true,
          },
        }),
    );
  }

  // DEACTIVATE USER (the record is kept to preserve history)
  async remove(id: string, actorId: string) {
    this.ensureNotSelf(id, actorId);
    const user = await this.findOne(id);

    return this.audit.track(
      { action: 'DEACTIVATE', entity: 'users', before: user },
      (tx) =>
        tx.users.update({
          where: { id },
          data: { is_active: false, updated_at: new Date() },
          select: {
            id: true,
            email: true,
            is_active: true,
          },
        }),
    );
  }

  // Prevents someone, such as the only administrator, locking themselves out
  private ensureNotSelf(id: string, actorId: string) {
    if (id.toLowerCase() === actorId.toLowerCase()) {
      throw new ConflictException('You cannot deactivate your own account');
    }
  }

  async assignRole(userId: string, roleId: string) {
    // Check whether the user exists
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Check whether the role exists
    const role = await this.prisma.roles.findUnique({
      where: { id: roleId },
      select: { id: true, name: true },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Check whether the user already has this role
    const existingAssignment = await this.prisma.user_roles.findUnique({
      where: {
        user_id_role_id: {
          user_id: userId,
          role_id: roleId,
        },
      },
    });

    if (existingAssignment) {
      throw new ConflictException('User already has this role');
    }

    // Create the assignment
    return this.audit.track({ action: 'ASSIGN', entity: 'user_roles' }, (tx) =>
      tx.user_roles.create({
        data: {
          user_id: userId,
          role_id: roleId,
        },
        include: {
          roles: true,
        },
      }),
    );
  }

  // GET ALL ROLES ASSIGNED TO A USER
  async getUserRoles(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user_roles.findMany({
      where: { user_id: userId },
      select: {
        id: true,
        assigned_at: true,
        roles: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    });
  }

  // REMOVE ROLE FROM USER
  async removeRole(userId: string, roleId: string) {
    // Check whether the assignment exists
    const assignment = await this.prisma.user_roles.findUnique({
      where: {
        user_id_role_id: {
          user_id: userId,
          role_id: roleId,
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException('User role assignment not found');
    }

    // Delete the assignment
    return this.audit.track(
      {
        action: 'UNASSIGN',
        entity: 'user_roles',
        before: assignment,
        after: null,
      },
      (tx) =>
        tx.user_roles.delete({
          where: {
            user_id_role_id: {
              user_id: userId,
              role_id: roleId,
            },
          },
          select: {
            id: true,
            user_id: true,
            role_id: true,
            assigned_at: true,
          },
        }),
    );
  }

  // Only changed values are checked, so that users linked to an organisation
  // that was later deactivated can still be edited
  private async ensureAffiliation(
    next: { ministry_id?: string | null; agency_id?: string | null },
    current: { ministry_id?: string | null; agency_id?: string | null },
  ) {
    const ministryChanged = next.ministry_id !== current.ministry_id;
    const agencyChanged = next.agency_id !== current.agency_id;

    if (next.ministry_id && ministryChanged) {
      const ministry = await this.prisma.ministries.findUnique({
        where: { id: next.ministry_id },
      });

      if (!ministry) {
        throw new NotFoundException('Ministry not found');
      }

      if (!ministry.is_active) {
        throw new ConflictException('Ministry is inactive');
      }
    }

    if (next.agency_id && (ministryChanged || agencyChanged)) {
      const agency = await this.prisma.agencies.findUnique({
        where: { id: next.agency_id },
      });

      if (!agency) {
        throw new NotFoundException('Agency not found');
      }

      if (agency.ministry_id !== next.ministry_id) {
        throw new BadRequestException(
          'Agency does not belong to the user ministry',
        );
      }

      if (agencyChanged && !agency.is_active) {
        throw new ConflictException('Agency is inactive');
      }
    }
  }
}
