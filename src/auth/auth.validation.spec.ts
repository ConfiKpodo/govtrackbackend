import { INestApplication, ValidationPipe } from '@nestjs/common';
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

describe('public auth routes', () => {
  const auth = { register: vi.fn(), login: vi.fn() };
  const user = {
    first_name: 'Ama',
    last_name: 'Mensah',
    email: 'ama@example.com',
    password: 'long-enough',
  };
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compile();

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
  beforeEach(() => vi.resetAllMocks());

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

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

  it('passes a valid login through', async () => {
    await post('/auth/login', { email: user.email, password: 'x' }).expect(201);
    expect(auth.login).toHaveBeenCalledWith(user.email, 'x');
  });
});
