import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InMemoryMailTransport, MailModule, Mailer } from '@nestjs/mail';
import { Test, type TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditService } from '../audit/audit.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordResetService } from './password-reset.service.js';

describe('PasswordResetService', () => {
  const secret = 'test-secret-that-is-long-enough-to-use';
  let module: TestingModule;
  let service: PasswordResetService;
  let mail: InMemoryMailTransport;
  let user: {
    id: string;
    email: string;
    password_hash: string;
    is_active: boolean;
  };

  const findUnique = vi.fn();
  const update = vi.fn();
  const track = vi.fn();

  beforeEach(async () => {
    vi.resetAllMocks();
    user = {
      id: '3f1c2b9e-6a43-4a0e-9a57-0b7f2f5d8c11',
      email: 'ama@example.com',
      password_hash: 'old-hash',
      is_active: true,
    };
    findUnique.mockImplementation(() => Promise.resolve({ ...user }));
    track.mockImplementation((_entry, work) => work({ users: { update } }));
    mail = new InMemoryMailTransport();

    module = await Test.createTestingModule({
      imports: [
        MailModule.forRoot({ transport: mail, from: 'test@example.com' }),
      ],
      providers: [
        PasswordResetService,
        { provide: PrismaService, useValue: { users: { findUnique } } },
        { provide: AuditService, useValue: { track } },
        { provide: JwtService, useValue: new JwtService({ secret }) },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            JWT_SECRET: secret,
            PASSWORD_RESET_URL: 'https://admin.example.org/reset-password',
          }),
        },
      ],
    }).compile();

    service = module.get(PasswordResetService);
  });

  afterEach(async () => {
    vi.useRealTimers();
    await module.close();
  });

  async function requestToken() {
    service.requestReset(user.email);
    await vi.waitFor(() => expect(mail.mails).toHaveLength(1));
    const url = new URL(mail.mails[0].text!.match(/https:\S+/)![0]);
    return new URLSearchParams(url.hash.slice(1)).get('token')!;
  }

  it('emails a link to the reset page, with the token in the fragment', async () => {
    service.requestReset(user.email);
    await vi.waitFor(() => expect(mail.mails).toHaveLength(1));

    expect(mail.mails[0].to[0]).toMatchObject({ address: user.email });
    expect(mail.mails[0].text).toContain(
      'https://admin.example.org/reset-password#token=',
    );
  });

  it.each([
    ['an unknown address', () => null],
    ['a deactivated user', () => ({ ...user, is_active: false })],
  ])('answers the same and sends nothing for %s', async (_name, found) => {
    const known = service.requestReset(user.email);
    await vi.waitFor(() => expect(mail.mails).toHaveLength(1));
    mail.clear();

    findUnique.mockResolvedValue(found());
    expect(service.requestReset(user.email)).toEqual(known);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mail.mails).toHaveLength(0);
  });

  it('answers normally when the email cannot be sent', async () => {
    const send = vi
      .spyOn(module.get(Mailer), 'send')
      .mockRejectedValue(new Error('mail server down'));

    expect(service.requestReset(user.email).message).toContain('If that email');
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
  });

  it('sets the new password, conditional on the old one, and audits it', async () => {
    const token = await requestToken();

    await service.resetPassword(token, 'a-new-password');

    const { where, data } = update.mock.calls[0][0];
    expect(where).toEqual({
      id: user.id,
      password_hash: 'old-hash',
      is_active: true,
    });
    expect(await bcrypt.compare('a-new-password', data.password_hash)).toBe(
      true,
    );
    expect(track).toHaveBeenCalledWith(
      { action: 'RESET_PASSWORD', entity: 'users', id: user.id, after: null },
      expect.any(Function),
    );
  });

  it('refuses a link once the password has changed', async () => {
    const token = await requestToken();
    user.password_hash = 'new-hash';

    await expect(service.resetPassword(token, 'a-new-password')).rejects.toThrow(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses the second of two simultaneous uses', async () => {
    const token = await requestToken();
    update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('not found', {
        code: 'P2025',
        clientVersion: 'test',
      }),
    );

    await expect(service.resetPassword(token, 'a-new-password')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses an expired link', async () => {
    const token = await requestToken();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 31 * 60_000);

    await expect(service.resetPassword(token, 'a-new-password')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses a link for a user deactivated after it was sent', async () => {
    const token = await requestToken();
    user.is_active = false;

    await expect(service.resetPassword(token, 'a-new-password')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses garbage and access tokens', async () => {
    const accessToken = new JwtService({ secret }).sign({ sub: user.id });

    for (const token of ['nonsense', accessToken]) {
      await expect(
        service.resetPassword(token, 'a-new-password'),
      ).rejects.toThrow(BadRequestException);
    }
    expect(update).not.toHaveBeenCalled();
  });

  it('issues a token that is not valid as an access token', async () => {
    const token = await requestToken();

    expect(() => new JwtService({ secret }).verify(token)).toThrow();
  });
});
