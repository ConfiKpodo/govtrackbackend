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

  const smtp = value('SMTP_URL');
  const resetUrl = value('PASSWORD_RESET_URL');

  if (smtp) {
    if (!/^smtps?:\/\//.test(smtp)) {
      errors.push('SMTP_URL must start with smtp:// or smtps://');
    }

    // Otherwise emails would go out from, or link to, a placeholder
    for (const name of ['MAIL_FROM', 'PASSWORD_RESET_URL']) {
      if (!value(name)) {
        errors.push(`${name} is required when SMTP_URL is set`);
      }
    }
  } else if (production) {
    logger.warn('SMTP_URL is not set: password reset emails will not be sent');
  }

  if (
    resetUrl &&
    !(URL.canParse(resetUrl) && /^https?:$/.test(new URL(resetUrl).protocol))
  ) {
    errors.push('PASSWORD_RESET_URL must be an http(s) URL');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid configuration: ${errors.join('; ')}`);
  }

  return env;
}
