import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { Prisma } from '../generated/prisma/client.js';
import { MilestonesService } from './milestones.service.js';

const decimal = (value: number) => new Prisma.Decimal(value);
const milestone = (weight: number, verified?: number) => ({
  id: `m${weight}`,
  title: 't',
  status: 'IN_PROGRESS',
  weight: decimal(weight),
  milestone_updates:
    verified === undefined
      ? []
      : [{ id: 'u', progress_percentage: decimal(verified) }],
});

describe('MilestonesService', () => {
  const prisma = {
    milestones: { findMany: vi.fn(), aggregate: vi.fn(), create: vi.fn() },
    $queryRaw: vi.fn(),
  };
  const access = { ensureAccess: vi.fn() };
  const service = new MilestonesService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );

  beforeEach(() => vi.resetAllMocks());

  it('weights verified progress and counts unverified work as zero', async () => {
    prisma.milestones.findMany.mockResolvedValue([
      milestone(60, 50),
      milestone(40),
    ]);

    await expect(service.progress('u1', 'p1')).resolves.toMatchObject({
      progress: 30,
      total_weight: 100,
      plan_complete: true,
    });
    expect(prisma.milestones.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          milestone_updates: expect.objectContaining({
            where: { verification_status: 'VERIFIED' },
            take: 1,
          }),
        },
      }),
    );
  });

  it('does not scale up an incomplete plan', async () => {
    prisma.milestones.findMany.mockResolvedValue([milestone(25, 100)]);

    await expect(service.progress('u1', 'p1')).resolves.toMatchObject({
      progress: 25,
      plan_complete: false,
    });
  });

  it('refuses weights totalling more than 100%', async () => {
    prisma.milestones.aggregate.mockResolvedValue({
      _sum: { weight: decimal(80.01) },
    });

    await expect(
      service.create('u1', 'p1', { title: 't', weight: 20 }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.milestones.create).not.toHaveBeenCalled();
  });

  it('allows weights totalling exactly 100%', async () => {
    prisma.milestones.aggregate.mockResolvedValue({
      _sum: { weight: decimal(80) },
    });
    prisma.milestones.create.mockResolvedValue({ id: 'm' });

    await service.create('u1', 'p1', { title: 't', weight: 20 });

    expect(prisma.milestones.create).toHaveBeenCalled();
  });
});
