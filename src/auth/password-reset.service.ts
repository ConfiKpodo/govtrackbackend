import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Mailer } from '@nestjs/mail';
import * as bcrypt from 'bcrypt';
import { createHmac } from 'node:crypto';

import { AuditService } from '../audit/audit.service.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TOKEN_LIFETIME_MINUTES = 30;
const PURPOSE = 'password-reset';
const DEFAULT_RESET_URL = 'http://localhost:5173/reset-password';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  requestReset(email: string) {
    // Not awaited: the answer, and the time it takes, must be the same whether
    // or not the address has an account
    void this.sendResetLink(email).catch((error: unknown) => {
      this.logger.error(
        'Could not send a password reset email',
        error instanceof Error ? error.stack : String(error),
      );
    });

    return {
      message:
        'If that email address has an account, a password reset link has been sent',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this.userFor(token);
    const password_hash = await bcrypt.hash(newPassword, 12);

    try {
      await this.audit.track(
        { action: 'RESET_PASSWORD', entity: 'users', id: user.id, after: null },
        (tx) =>
          tx.users.update({
            // Matching the old hash lets only one of two simultaneous uses
            // of the same link succeed
            where: {
              id: user.id,
              password_hash: user.password_hash,
              is_active: true,
            },
            data: { password_hash },
          }),
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw this.invalidToken();
      }

      throw error;
    }

    return { message: 'Password reset successfully' };
  }

  private async sendResetLink(email: string) {
    const user = await this.prisma.users.findUnique({ where: { email } });

    if (!user || !user.is_active) {
      return;
    }

    const token = await this.jwt.signAsync(
      { sub: user.id, purpose: PURPOSE },
      {
        secret: this.keyFor(user.password_hash),
        expiresIn: `${TOKEN_LIFETIME_MINUTES}m`,
      },
    );

    // In the fragment, which browsers do not send to servers or in referrers
    const url = new URL(
      this.config.get<string>('PASSWORD_RESET_URL') || DEFAULT_RESET_URL,
    );
    url.hash = new URLSearchParams({ token }).toString();

    await this.mailer.send({
      to: user.email,
      subject: 'Reset your GovTrack Ghana password',
      text: [
        'We received a request to reset the password for your GovTrack Ghana account.',
        '',
        `Open this link within ${TOKEN_LIFETIME_MINUTES} minutes to choose a new password:`,
        url.toString(),
        '',
        'The link works once. If you did not ask for it, ignore this email and your password will stay the same.',
      ].join('\n'),
    });
  }

  private async userFor(token: string) {
    // Read unverified, only to find whose key to verify the token with
    const claims: unknown = this.jwt.decode(token);
    const id = (claims as { sub?: unknown } | null)?.sub;

    if (typeof id !== 'string' || !UUID.test(id)) {
      throw this.invalidToken();
    }

    const user = await this.prisma.users.findUnique({ where: { id } });

    if (!user || !user.is_active) {
      throw this.invalidToken();
    }

    try {
      const verified = await this.jwt.verifyAsync<{ purpose?: string }>(token, {
        secret: this.keyFor(user.password_hash),
        algorithms: ['HS256'],
      });

      if (verified.purpose !== PURPOSE) {
        throw this.invalidToken();
      }
    } catch {
      throw this.invalidToken();
    }

    return user;
  }

  // The key includes the current password hash, so a token stops working as
  // soon as the password changes, and nothing has to be stored. It also differs
  // from JWT_SECRET, so a reset token cannot be used as an access token
  private keyFor(passwordHash: string) {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET'))
      .update(`${PURPOSE}:${passwordHash}`)
      .digest('hex');
  }

  private invalidToken() {
    return new BadRequestException(
      'This password reset link is invalid or has expired',
    );
  }
}
