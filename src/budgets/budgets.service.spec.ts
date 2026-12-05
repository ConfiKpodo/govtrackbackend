import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { Prisma } from '../generated/prisma/client.js';
import { CreateFundReleaseDto } from '../fund-releases/dto/create-fund-release.dto.js';
import { BudgetsService } from './budgets.service.js';

const sum = (value: string) => ({
  _sum: { amount: new Prisma.Decimal(value) },
});

describe('BudgetsService', () => {
  const prisma = {
    project_budgets: { findMany: vi.fn() },
    fund_releases: { aggregate: vi.fn() },
    expenditures: { aggregate: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const service = new BudgetsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );

  beforeEach(() => vi.resetAllMocks());

  it('keeps each figure and each currency separate', async () => {
    prisma.project_budgets.findMany.mockResolvedValue(
      ['GHS', 'GHS', 'USD'].map((currency, i) => ({
        id: `b${i}`,
        fiscal_year: 2026 - i,
        currency,
        approved_amount: new Prisma.Decimal('1000'),
      })),
    );
    prisma.fund_releases.aggregate.mockResolvedValue(sum('600'));
    prisma.expenditures.aggregate.mockImplementation(({ where }) => {
      const statuses: string[] = where.payment_status.in;
      if (statuses.includes('PENDING_APPROVAL')) return sum('50');
      return sum(statuses.includes('APPROVED') ? '400' : '250');
    });

    const { totals } = await service.summary('u1', 'p1');

    expect(totals).toEqual([
      {
        currency: 'GHS',
        approved_budget: '2000.00',
        released_funds: '1200.00',
        pending_expenditure: '100.00',
        approved_expenditure: '800.00',
        paid_expenditure: '500.00',
        available_funds: '700.00',
      },
      expect.objectContaining({ currency: 'USD', available_funds: '350.00' }),
    ]);
  });
});

describe('money validation', () => {
  it.each([
    ['1500000.00', 0],
    ['0.01', 0],
    ['0', 1],
    ['0.00', 1],
    ['-5', 1],
    ['1.005', 1],
    [1500, 1],
  ])('release amount %j gives %i error(s)', async (amount, count) => {
    const dto = plainToInstance(CreateFundReleaseDto, {
      amount,
      release_date: '2026-01-01',
    });

    await expect(validate(dto)).resolves.toHaveLength(count);
  });
});
