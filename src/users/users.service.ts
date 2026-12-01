import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // GET ALL USERS
  async findAll() {
    return this.prisma.users.findMany({
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone: true,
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

    const password_hash = await bcrypt.hash(dto.password, 12);

    return this.prisma.users.create({
      data: {
        first_name: dto.first_name,
        last_name: dto.last_name,
        email: dto.email,
        password_hash,
        phone: dto.phone,
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone: true,
        is_active: true,
      },
    });
  }

  // UPDATE USER
  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    const data: any = {
      first_name: dto.first_name,
      last_name: dto.last_name,
      email: dto.email,
      phone: dto.phone,
    };

    if (dto.password) {
      data.password_hash = await bcrypt.hash(dto.password, 12);
    }

    return this.prisma.users.update({
      where: { id },
      data,
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone: true,
        is_active: true,
      },
    });
  }

  // DELETE USER
  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.users.delete({
      where: { id },
      select: {
        id: true,
        email: true,
      },
    });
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
  return this.prisma.user_roles.create({
    data: {
      user_id: userId,
      role_id: roleId,
    },
    include: {
      roles: true,
    },
  });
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
    return this.prisma.user_roles.delete({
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
    });
  }


}