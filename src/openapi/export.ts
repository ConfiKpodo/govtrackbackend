import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { createDocument } from './document.js';

// Writes the API description to a file for frontend developers and tools.
// Preview mode reads the routes without connecting to the database
const app = await NestFactory.create(AppModule, {
  preview: true,
  logger: ['error'],
});

writeFileSync(
  'docs/openapi.json',
  `${JSON.stringify(createDocument(app), null, 2)}\n`,
);
await app.close();
console.log('Wrote docs/openapi.json');
process.exit(0);
