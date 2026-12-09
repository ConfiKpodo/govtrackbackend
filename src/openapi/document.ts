import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function createDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('GovTrack Ghana API')
    .setDescription(
      'Government project management, monitoring and public transparency.\n\n' +
        'Routes marked with a lock need a token from POST /auth/login. ' +
        'Their 403 response names the permission required. Project routes also ' +
        'need access to that project. Routes under /public need no sign-in.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  return SwaggerModule.createDocument(app, config);
}

// The documentation lists every route to anyone who can reach it, so in
// production it is served only on request
export function docsEnabled() {
  return (
    process.env.NODE_ENV !== 'production' ||
    process.env.SWAGGER_ENABLED === 'true'
  );
}

export function setupDocs(app: INestApplication) {
  if (docsEnabled()) {
    SwaggerModule.setup('docs', app, () => createDocument(app), {
      jsonDocumentUrl: 'docs-json',
    });
  }
}
