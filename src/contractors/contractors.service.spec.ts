import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractorsService } from './contractors.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('ContractorsService', () => {
  const prisma = {
    contractors: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
    contracts: { count: vi.fn() },
  };
  const service = new ContractorsService(prisma as never, fakeAudit(prisma));

  beforeEach(() => vi.resetAllMocks());

  it('rejects a duplicate registration number', async () => {
    prisma.contractors.findUnique.mockResolvedValue({ id: 'c1' });

    await expect(
      service.create({ company_name: 'Acme', registration_number: 'R1' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.contractors.create).not.toHaveBeenCalled();
  });

  it('will not delete a contractor that has contracts', async () => {
    prisma.contractors.findUnique.mockResolvedValue({ id: 'c1' });
    prisma.contracts.count.mockResolvedValue(1);

    await expect(service.remove('c1')).rejects.toThrow(ConflictException);
    expect(prisma.contractors.delete).not.toHaveBeenCalled();
  });
});
