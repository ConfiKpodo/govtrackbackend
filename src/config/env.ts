import { Logger } from '@nestjs/common';

const MIN_SECRET_LENGTH = 32;

export function corsOrigins(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

// Stops the application at startup on a configuration that would be unsafe.
// With NODE_ENV=production, warnings about secrets become errors
export function validateEnv(env: Record<string, unknown>) {
  const value = (name: string) => env[name] as string | undefined;
  const production = value('NODE_ENV') === 'production';
  const logger = new Logger('Configuration');
  const errors: string[] = [];

  for (const name of ['DATABASE_URL', 'JWT_SECRET']) {
    if (!value(name)) {
      errors.push(`${name} is required`);
    }
  }

  const secret = value('JWT_SECRET');

  if (secret && secret.length < MIN_SECRET_LENGTH) {
    const message = `JWT_SECRET should be at least ${MIN_SECRET_LENGTH} random characters`;

    if (production) {
      errors.push(message);
    } else {
      logger.warn(message);
    }
  }

  const origins = corsOrigins(value('CORS_ORIGINS'));

  for (const origin of origins) {
    // Exactly scheme, host and port: what a browser sends
    if (!/^https?:\/\/[^/*\s]+$/.test(origin)) {
      errors.push(`CORS_ORIGINS entry "${origin}" is not an origin`);
    }
  }

  if (production && origins.length === 0) {
    logger.warn('CORS_ORIGINS is empty: browsers on other origins are refused');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid configuration: ${errors.join('; ')}`);
  }

  return env;
}
