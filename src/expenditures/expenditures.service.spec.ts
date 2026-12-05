import { ConflictException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { ExpendituresService } from './expenditures.service.js';

describe('ExpendituresService', () => {
  const prisma = { expenditures: { findFirst: vi.fn(), update: vi.fn() } };
  const budgets = { findOne: vi.fn() };
  const service = new ExpendituresService(
    prisma as never,
    budgets as never,
    fakeAudit(prisma),
  );
  const existing = (payment_status: string) =>
    prisma.expenditures.findFirst.mockResolvedValue({
      recorded_by: 'clerk',
      payment_status,
    });
  const reject = (userId: string) =>
    service.decide(userId, 'p1', 'b1', 'e1', {
      decision: 'REJECTED',
      remarks: 'duplicate',
    });

  beforeEach(() => vi.resetAllMocks());

  it('stops the recorder deciding their own expenditure', async () => {
    existing('PENDING_APPROVAL');

    await expect(reject('clerk')).rejects.toThrow(ForbiddenException);
    expect(prisma.expenditures.update).not.toHaveBeenCalled();
  });

  it('stops others editing a draft', async () => {
    existing('DRAFT');

    await expect(
      service.update('manager', 'p1', 'b1', 'e1', { amount: '1' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('will not pay an unapproved expenditure', async () => {
    existing('PENDING_APPROVAL');

    await expect(
      service.pay('payer', 'p1', 'b1', 'e1', { payment_reference: 'x' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.expenditures.update).not.toHaveBeenCalled();
  });

  it('stores no approver on a rejection', async () => {
    existing('PENDING_APPROVAL');
    prisma.expenditures.update.mockResolvedValue({ id: 'e1' });

    await reject('manager');

    expect(prisma.expenditures.update).toHaveBeenCalledWith({
      where: { id: 'e1', payment_status: 'PENDING_APPROVAL' },
      data: { payment_status: 'REJECTED', updated_at: expect.any(Date) },
    });
  });
});
