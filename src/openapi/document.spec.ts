import { afterEach, describe, expect, it, vi } from 'vitest';
import { docsEnabled } from './document.js';

describe('API documentation', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['development', '', true],
    ['production', '', false],
    ['production', 'true', true],
  ])('in %s with SWAGGER_ENABLED=%s is served: %s', (mode, flag, served) => {
    vi.stubEnv('NODE_ENV', mode);
    vi.stubEnv('SWAGGER_ENABLED', flag);

    expect(docsEnabled()).toBe(served);
  });
});
