import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FundingSourcesService } from './funding-sources.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('FundingSourcesService', () => {
  const prisma = {
    funding_sources: { findUnique: vi.fn(), delete: vi.fn() },
    fund_releases: { count: vi.fn() },
  };
  const service = new FundingSourcesService(prisma as never, fakeAudit(prisma));

  beforeEach(() => vi.resetAllMocks());

  it('will not delete a funding source that has releases', async () => {
    prisma.funding_sources.findUnique.mockResolvedValue({ id: 'f1' });
    prisma.fund_releases.count.mockResolvedValue(1);

    await expect(service.remove('f1')).rejects.toThrow(ConflictException);
    expect(prisma.funding_sources.delete).not.toHaveBeenCalled();
  });
});
