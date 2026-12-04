import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { ReviewProgressReportDto } from './dto/review-progress-report.dto.js';
import { ProgressReportsService } from './progress-reports.service.js';

describe('ProgressReportsService', () => {
  const prisma = {
    progress_reports: { findFirst: vi.fn(), update: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const service = new ProgressReportsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );

  beforeEach(() => vi.resetAllMocks());

  it('stops submitters reviewing their own report', async () => {
    prisma.progress_reports.findFirst.mockResolvedValue({
      submitted_by: 'author',
      review_status: 'PENDING_REVIEW',
    });

    await expect(
      service.review('author', 'p1', 'r1', { review_status: 'APPROVED' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.progress_reports.update).not.toHaveBeenCalled();
  });

  it.each([
    ['APPROVED', 0],
    ['REJECTED', 1],
    ['NEEDS_REVISION', 1],
  ])('requires remarks for %s: %i error(s)', async (review_status, count) => {
    const dto = plainToInstance(ReviewProgressReportDto, { review_status });

    await expect(validate(dto)).resolves.toHaveLength(count);
  });
});
