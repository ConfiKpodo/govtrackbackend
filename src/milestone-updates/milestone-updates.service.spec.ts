import { ConflictException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { MilestoneUpdatesService } from './milestone-updates.service.js';

describe('MilestoneUpdatesService', () => {
  const prisma = {
    milestone_updates: { findFirst: vi.fn(), update: vi.fn() },
  };
  const milestones = { findOne: vi.fn() };
  const service = new MilestoneUpdatesService(
    prisma as never,
    milestones as never,
    fakeAudit(prisma),
  );
  const verify = (userId: string) =>
    service.verify(userId, 'p1', 'm1', 'x1', {
      verification_status: 'VERIFIED',
    });
  const pending = { submitted_by: 'author', verification_status: 'PENDING' };

  beforeEach(() => vi.resetAllMocks());

  it('stops submitters verifying their own update', async () => {
    prisma.milestone_updates.findFirst.mockResolvedValue(pending);

    await expect(verify('author')).rejects.toThrow(ForbiddenException);
    expect(prisma.milestone_updates.update).not.toHaveBeenCalled();
  });

  it('does not change an earlier decision', async () => {
    prisma.milestone_updates.findFirst.mockResolvedValue({
      ...pending,
      verification_status: 'REJECTED',
    });

    await expect(verify('reviewer')).rejects.toThrow(ConflictException);
    expect(prisma.milestone_updates.update).not.toHaveBeenCalled();
  });

  it('records the reviewer and time', async () => {
    prisma.milestone_updates.findFirst.mockResolvedValue(pending);
    prisma.milestone_updates.update.mockResolvedValue({ id: 'x1' });

    await verify('reviewer');

    expect(prisma.milestone_updates.update).toHaveBeenCalledWith({
      where: { id: 'x1', verification_status: 'PENDING' },
      data: expect.objectContaining({
        verified_by: 'reviewer',
        verified_at: expect.any(Date),
      }),
    });
  });
});
