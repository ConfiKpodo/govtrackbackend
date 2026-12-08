import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApp } from './app.setup.js';
import { validateEnv } from './config/env.js';

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return 'pong';
  }
}

describe('application setup', () => {
  let app: NestExpressApplication;

  const start = async (env: Record<string, string>) => {
    for (const [name, value] of Object.entries(env)) {
      vi.stubEnv(name, value);
    }

    const module = await Test.createTestingModule({
      controllers: [PingController],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  };
  const allowed = async (origin: string) =>
    (await request(app.getHttpServer()).get('/ping').set('Origin', origin))
      .headers['access-control-allow-origin'];

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app?.close();
  });

  it('allows only the listed origins', async () => {
    await start({ CORS_ORIGINS: 'https://portal.example.org/' });

    expect(await allowed('https://portal.example.org')).toBe(
      'https://portal.example.org',
    );
    expect(await allowed('https://evil.example.org')).toBeUndefined();
    expect(await allowed('http://localhost:5173')).toBeUndefined();
  });

  it.each([
    ['development', 'http://localhost:5173'],
    ['production', undefined],
  ])('with no list, in %s allows localhost: %s', async (mode, header) => {
    await start({ CORS_ORIGINS: '', NODE_ENV: mode });

    expect(await allowed('http://localhost:5173')).toBe(header);
    expect(await allowed('http://localhost.evil.com')).toBeUndefined();
  });

  it('sends security headers', async () => {
    await start({});

    const { headers } = await request(app.getHttpServer()).get('/ping');

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  const env = { DATABASE_URL: 'postgres://x', JWT_SECRET: 's'.repeat(32) };

  it.each([
    [{ JWT_SECRET: '' }, /JWT_SECRET is required/],
    [{ JWT_SECRET: 'short', NODE_ENV: 'production' }, /at least 32/],
    [{ CORS_ORIGINS: '*' }, /not an origin/],
    [{ CORS_ORIGINS: 'https://a.org/path' }, /not an origin/],
  ])('refuses to start with %j', (change, message) => {
    expect(() => validateEnv({ ...env, ...change })).toThrow(message);
  });

  it('only warns about a short secret outside production', () => {
    expect(() => validateEnv({ ...env, JWT_SECRET: 'short' })).not.toThrow();
  });
});
