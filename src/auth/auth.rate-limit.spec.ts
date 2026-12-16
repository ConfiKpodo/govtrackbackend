import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '../common/rate-limits.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('auth rate limiting', () => {
  const auth = { login: vi.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([DEFAULT_RATE_LIMIT])],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: PasswordResetService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('blocks the sixth login attempt within a minute', async () => {
    const login = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'ama@example.com', password: 'guess' });

    for (let attempt = 0; attempt < 5; attempt++) {
      await login().expect(201);
    }

    await login().expect(429);
    expect(auth.login).toHaveBeenCalledTimes(5);
  });
});
