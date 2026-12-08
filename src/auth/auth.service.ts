import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private audit: AuditService,
  ) {}

  private dummyHash?: Promise<string>;

  private unknownUserHash() {
    this.dummyHash ??= bcrypt.hash('no such user', 12);
    return this.dummyHash;
  }

  // REGISTER USER
  async register(data: {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
    phone?: string;
  }) {
    const existingUser = await this.prisma.users.findUnique({
      where: {
        email: data.email,
      },
    });

    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const password_hash = await bcrypt.hash(data.password, 12);

    const user = await this.audit.track(
      { action: 'REGISTER', entity: 'users' },
      (tx) =>
        tx.users.create({
          data: {
            first_name: data.first_name,
            last_name: data.last_name,
            email: data.email,
            password_hash,
            phone: data.phone,
          },
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
          },
        }),
    );

    return user;
  }

  // LOGIN USER
  async login(email: string, password: string) {
    const user = await this.prisma.users.findUnique({
      where: { email },
    });

    // Compared even when there is no such user, so that response times do not
    // reveal which addresses have accounts
    const passwordMatch = await bcrypt.compare(
      password,
      user?.password_hash ?? (await this.unknownUserHash()),
    );

    if (!user || !passwordMatch || !user.is_active) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = {
      sub: user.id,
      email: user.email,
    };

    const access_token = await this.jwtService.signAsync(payload);

    return {
      access_token,
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
      },
    };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password_hash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await this.audit.track(
      { action: 'CHANGE_PASSWORD', entity: 'users', id: userId, after: null },
      (tx) =>
        tx.users.update({
          where: { id: userId },
          data: {
            password_hash: newPasswordHash,
          },
        }),
    );

    return {
      message: 'Password changed successfully',
    };
  }
}
