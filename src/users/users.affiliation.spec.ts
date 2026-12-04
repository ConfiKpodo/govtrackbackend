import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { UsersService } from './users.service.js';

describe('UsersService affiliation', () => {
  const prisma = {
    users: { findUnique: vi.fn(), update: vi.fn() },
    ministries: { findUnique: vi.fn() },
    agencies: { findUnique: vi.fn() },
  };
  const service = new UsersService(prisma as never, fakeAudit(prisma));

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.users.findUnique.mockResolvedValue({
      id: 'u1',
      ministry_id: 'm1',
      agency_id: null,
    });
    prisma.agencies.findUnique.mockResolvedValue({
      ministry_id: 'm2',
      is_active: true,
    });
  });

  it('rejects an agency from another ministry', async () => {
    await expect(
      service.update('u1', { agency_id: 'a1' }, 'admin'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.users.update).not.toHaveBeenCalled();
  });

  it('accepts a matching ministry and agency', async () => {
    prisma.ministries.findUnique.mockResolvedValue({ is_active: true });
    prisma.users.update.mockResolvedValue({ id: 'u1' });

    await service.update('u1', { ministry_id: 'm2', agency_id: 'a1' }, 'admin');

    expect(prisma.users.update).toHaveBeenCalled();
  });
});
