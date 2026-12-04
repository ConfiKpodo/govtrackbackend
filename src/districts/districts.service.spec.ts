import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DistrictsService } from './districts.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('DistrictsService', () => {
  const prisma = {
    districts: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    regions: { findUnique: vi.fn() },
    projects: { count: vi.fn() },
  };
  const service = new DistrictsService(prisma as never, fakeAudit(prisma));
  const dto = { region_id: 'r1', name: 'Kumasi Metropolitan' };

  beforeEach(() => vi.resetAllMocks());

  it('requires an existing region', async () => {
    prisma.regions.findUnique.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
    expect(prisma.districts.create).not.toHaveBeenCalled();
  });

  it('will not move a district that has projects', async () => {
    prisma.districts.findUnique.mockResolvedValue({ id: 'd1', ...dto });
    prisma.projects.count.mockResolvedValue(1);

    await expect(service.update('d1', { region_id: 'r2' })).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.districts.update).not.toHaveBeenCalled();
  });

  it('will not delete a district that has projects', async () => {
    prisma.districts.findUnique.mockResolvedValue({ id: 'd1', ...dto });
    prisma.projects.count.mockResolvedValue(1);

    await expect(service.remove('d1')).rejects.toThrow(ConflictException);
    expect(prisma.districts.delete).not.toHaveBeenCalled();
  });
});
