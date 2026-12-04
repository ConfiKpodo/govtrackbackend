import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsService } from './projects.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('ProjectsService', () => {
  const prisma = {
    ministries: { findUnique: vi.fn() },
    regions: { findUnique: vi.fn() },
    districts: { findUnique: vi.fn() },
    projects: { findUnique: vi.fn(), create: vi.fn() },
  };
  const access = { canUseMinistry: vi.fn() };
  const service = new ProjectsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );
  const dto = {
    project_code: 'P-1',
    title: 'Road',
    sector: 'Transport',
    ministry_id: 'm1',
    region_id: 'r1',
  };

  beforeEach(() => {
    vi.resetAllMocks();
    access.canUseMinistry.mockResolvedValue(true);
    prisma.ministries.findUnique.mockResolvedValue({ is_active: true });
    prisma.regions.findUnique.mockResolvedValue({ id: 'r1' });
  });

  it("refuses another ministry's project", async () => {
    access.canUseMinistry.mockResolvedValue(false);

    await expect(service.create('u1', dto)).rejects.toThrow(ForbiddenException);
    expect(prisma.projects.create).not.toHaveBeenCalled();
  });

  it('rejects a district from another region', async () => {
    prisma.districts.findUnique.mockResolvedValue({ region_id: 'r2' });

    await expect(
      service.create('u1', { ...dto, district_id: 'd1' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.projects.create).not.toHaveBeenCalled();
  });

  it('rejects an end date before the start date', async () => {
    await expect(
      service.create('u1', {
        ...dto,
        start_date: '2026-05-01',
        expected_end_date: '2026-04-01',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.projects.create).not.toHaveBeenCalled();
  });

  it('records the authenticated user as creator', async () => {
    await service.create('u1', dto);

    expect(prisma.projects.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ created_by: 'u1' }),
    });
  });
});
