import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AgenciesService } from './agencies.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('AgenciesService', () => {
  const prisma = {
    agencies: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    ministries: { findUnique: vi.fn() },
    projects: { count: vi.fn() },
    users: { count: vi.fn() },
  };
  const service = new AgenciesService(prisma as never, fakeAudit(prisma));
  const dto = { ministry_id: 'm1', name: 'Ghana Health Service' };

  beforeEach(() => vi.resetAllMocks());

  it('requires an existing ministry', async () => {
    prisma.ministries.findUnique.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
    expect(prisma.agencies.create).not.toHaveBeenCalled();
  });

  it('rejects an inactive ministry', async () => {
    prisma.ministries.findUnique.mockResolvedValue({ is_active: false });

    await expect(service.create(dto)).rejects.toThrow(ConflictException);
    expect(prisma.agencies.create).not.toHaveBeenCalled();
  });

  it('will not move an agency that has projects', async () => {
    prisma.agencies.findUnique.mockResolvedValue({ id: 'a1', ...dto });
    prisma.projects.count.mockResolvedValue(1);
    prisma.users.count.mockResolvedValue(0);

    await expect(service.update('a1', { ministry_id: 'm2' })).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.agencies.update).not.toHaveBeenCalled();
  });
});
