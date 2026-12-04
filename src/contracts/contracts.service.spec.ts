import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { ContractsService } from './contracts.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('ContractsService', () => {
  const prisma = { contracts: { findFirst: vi.fn(), update: vi.fn() } };
  const access = { ensureAccess: vi.fn() };
  const service = new ContractsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.contracts.findFirst.mockResolvedValue({
      status: 'AWARDED',
      contractor_id: 'c1',
      contract_amount: new Prisma.Decimal('100.00'),
      currency: 'GHS',
    });
  });

  it.each([
    { contract_amount: '200' },
    { currency: 'USD' },
    { status: 'DRAFT' },
  ])('rejects %o after DRAFT', async (change) => {
    await expect(service.update('u1', 'p1', 'k1', change)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.contracts.update).not.toHaveBeenCalled();
  });

  it('allows a status change with the same amount', async () => {
    await service.update('u1', 'p1', 'k1', {
      status: 'ACTIVE',
      contract_amount: '100',
    });

    expect(prisma.contracts.update).toHaveBeenCalled();
  });
});
