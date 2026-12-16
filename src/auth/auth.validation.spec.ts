import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('auth routes', () => {
  const auth = { register: vi.fn(), login: vi.fn() };
  const reset = { requestReset: vi.fn(), resetPassword: vi.fn() };
  const user = {
    first_name: 'Ama',
    last_name: 'Mensah',
    email: 'ama@example.com',
    password: 'long-enough',
  };
  const findRoles = vi.fn();
  const grant = (...names: string[]) =>
    findRoles.mockResolvedValue([
      {
        roles: {
          role_permissions: names.map((name) => ({ permissions: { name } })),
        },
      },
    ]);
  let signedIn: boolean;
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: PasswordResetService, useValue: reset },
        {
          provide: PrismaService,
          useValue: { user_roles: { findMany: findRoles } },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          if (!signedIn) throw new UnauthorizedException();
          context.switchToHttp().getRequest().user = { id: 'admin-id' };
          return true;
        },
      })
      .compile();

    app = module.createNestApplication();
    // Same options as main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => {
    vi.resetAllMocks();
    signedIn = true;
    grant('users.create');
  });

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

  it('refuses self-registration', async () => {
    signedIn = false;
    await post('/auth/register', user).expect(401);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('refuses registration by a user without users.create', async () => {
    grant('users.read');
    await post('/auth/register', user).expect(403);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('accepts a valid registration', async () => {
    await post('/auth/register', user).expect(201);
    expect(auth.register).toHaveBeenCalled();
  });

  it.each([
    { email: 'not-an-email' },
    { password: 'short' },
    { first_name: '' },
    { ministry_id: '7b0e8f4e-2f0a-4c55-9d0c-3a1b2c3d4e5f' },
    { is_active: true },
  ])('rejects registration with %o', async (change) => {
    await post('/auth/register', { ...user, ...change }).expect(400);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects a login without a password', async () => {
    await post('/auth/login', { email: user.email }).expect(400);
    expect(auth.login).not.toHaveBeenCalled();
  });

  it.each([{}, { email: 'not-an-email' }])(
    'rejects a forgotten password request with %o',
    async (body) => {
      await post('/auth/forgot-password', body).expect(400);
      expect(reset.requestReset).not.toHaveBeenCalled();
    },
  );

  it('passes a forgotten password request through', async () => {
    await post('/auth/forgot-password', { email: user.email }).expect(200);
    expect(reset.requestReset).toHaveBeenCalledWith(user.email);
  });

  it.each([
    { new_password: 'long-enough' },
    { token: 'abc' },
    { token: 'abc', new_password: 'short' },
    { token: 'abc', new_password: 'x'.repeat(73) },
  ])('rejects a password reset with %o', async (body) => {
    await post('/auth/reset-password', body).expect(400);
    expect(reset.resetPassword).not.toHaveBeenCalled();
  });

  it('passes a valid password reset through', async () => {
    await post('/auth/reset-password', {
      token: 'abc',
      new_password: 'long-enough',
    }).expect(200);
    expect(reset.resetPassword).toHaveBeenCalledWith('abc', 'long-enough');
  });

  it('passes a valid login through', async () => {
    await post('/auth/login', { email: user.email, password: 'x' }).expect(201);
    expect(auth.login).toHaveBeenCalledWith(user.email, 'x');
  });
});
