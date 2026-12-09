import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { corsOrigins } from './config/env.js';
import { setupDocs } from './openapi/document.js';

// Without a list, only a developer's own machine is allowed, and nothing at all
// in production
const LOCAL_ORIGINS = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Everything applied to the running application, kept here so tests can use it
export function configureApp(app: NestExpressApplication) {
  // Behind a reverse proxy, set TRUST_PROXY (for example "loopback" or the
  // proxy's address range) so that rate limits and audit logs see the client's
  // IP rather than the proxy's
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', process.env.TRUST_PROXY);
  }

  // Security headers. Resources may be embedded by other origins so that a
  // separate frontend can show public photos
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  const origins = corsOrigins(process.env.CORS_ORIGINS);
  const fallback =
    process.env.NODE_ENV === 'production' ? false : LOCAL_ORIGINS;

  // Sign-in uses the Authorization header, not cookies, so credentials stay off
  app.enableCors({
    origin: origins.length > 0 ? origins : fallback,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Range'],
    exposedHeaders: [
      'Content-Disposition',
      'Content-Length',
      'Content-Range',
      'Retry-After',
    ],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Lets requests finish and closes the database on shutdown
  app.enableShutdownHooks();

  setupDocs(app);
}
