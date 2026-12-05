import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { ensureWithinLimits } from './budget-ledger.js';

describe('budget limits', () => {
  const tx = {
    project_budgets: { findUnique: vi.fn() },
    fund_releases: { aggregate: vi.fn() },
    expenditures: { aggregate: vi.fn() },
  };
  const amounts = (released: string, committed: string, paid: string) => {
    const sum = (value: string) => ({
      _sum: { amount: new Prisma.Decimal(value) },
    });
    tx.fund_releases.aggregate.mockResolvedValue(sum(released));
    tx.expenditures.aggregate.mockImplementation(({ where }) => {
      const statuses: string[] = where.payment_status.in;
      if (statuses.includes('PENDING_APPROVAL')) return sum('999999');
      return sum(statuses.includes('APPROVED') ? committed : paid);
    });
  };
  const check = () => ensureWithinLimits(tx as never, 'b1');

  beforeEach(() => {
    vi.resetAllMocks();
    tx.project_budgets.findUnique.mockResolvedValue({
      approved_amount: new Prisma.Decimal('100.00'),
    });
  });

  it('allows amounts exactly at the limits', async () => {
    amounts('100.00', '100.00', '100.00');
    await expect(check()).resolves.toBeUndefined();
  });

  it.each([
    ['releases above the budget', '100.01', '0', '0'],
    ['approvals above the budget', '100', '100.01', '0'],
    ['payments above releases', '50', '60', '50.01'],
  ])('rejects %s', async (_, released, committed, paid) => {
    amounts(released, committed, paid);
    await expect(check()).rejects.toThrow(ConflictException);
  });
});
