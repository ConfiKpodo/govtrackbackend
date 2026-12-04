import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PERMISSIONS, REGIONS } from './seed-data.js';

const src = join(import.meta.dirname, '..');

describe('seed data', () => {
  it('includes every permission the controllers require', () => {
    const required = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.controller.ts'))
      .flatMap((file) => [
        ...readFileSync(join(src, file), 'utf8').matchAll(
          /@Permissions\(([^)]*)\)/g,
        ),
      ])
      .flatMap((match) => [...match[1].matchAll(/'([^']+)'/g)])
      .map((match) => match[1]);

    expect(required.length).toBeGreaterThan(0);
    expect(required.filter((name) => !PERMISSIONS.includes(name))).toEqual([]);
  });

  it('has 16 regions with unique names and codes', () => {
    expect(new Set(REGIONS.map((region) => region.name)).size).toBe(16);
    expect(new Set(REGIONS.map((region) => region.code)).size).toBe(16);
  });
});
