import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MinistriesService } from './ministries.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('MinistriesService', () => {
  const prisma = {
    ministries: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    agencies: { count: vi.fn() },
  };
  const service = new MinistriesService(prisma as never, fakeAudit(prisma));

  beforeEach(() => vi.resetAllMocks());

  it('rejects a duplicate name', async () => {
    prisma.ministries.findUnique.mockResolvedValue({ id: '1' });

    await expect(
      service.create({ name: 'Health', code: 'MOH' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.ministries.create).not.toHaveBeenCalled();
  });

  it('will not deactivate a ministry with active agencies', async () => {
    prisma.ministries.findUnique.mockResolvedValue({ id: '1' });
    prisma.agencies.count.mockResolvedValue(2);

    await expect(service.remove('1')).rejects.toThrow(ConflictException);
    expect(prisma.ministries.update).not.toHaveBeenCalled();
  });

  it('deactivates instead of deleting', async () => {
    prisma.ministries.findUnique.mockResolvedValue({ id: '1' });
    prisma.agencies.count.mockResolvedValue(0);

    await service.remove('1');

    expect(prisma.ministries.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { is_active: false, updated_at: expect.any(Date) },
    });
  });
});
