import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegionsService } from './regions.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('RegionsService', () => {
  const prisma = {
    regions: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
    districts: { count: vi.fn() },
    projects: { count: vi.fn() },
  };
  const service = new RegionsService(prisma as never, fakeAudit(prisma));

  beforeEach(() => vi.resetAllMocks());

  it('rejects a duplicate name', async () => {
    prisma.regions.findUnique.mockResolvedValue({ id: 'r1' });

    await expect(
      service.create({ name: 'Ashanti', code: 'AH' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.regions.create).not.toHaveBeenCalled();
  });

  it('will not delete a region that has districts', async () => {
    prisma.regions.findUnique.mockResolvedValue({ id: 'r1' });
    prisma.districts.count.mockResolvedValue(1);
    prisma.projects.count.mockResolvedValue(0);

    await expect(service.remove('r1')).rejects.toThrow(ConflictException);
    expect(prisma.regions.delete).not.toHaveBeenCalled();
  });
});
