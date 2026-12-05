import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { CreateInspectionDto } from './dto/create-inspection.dto.js';
import { InspectionsService } from './inspections.service.js';

describe('InspectionsService', () => {
  const prisma = {
    inspections: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    permissions: { count: vi.fn() },
    audit_logs: { count: vi.fn() },
    project_media: { count: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const service = new InspectionsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );
  const review = { verification_status: 'VERIFIED' };

  beforeEach(() => vi.resetAllMocks());

  it('stops inspectors reviewing their own inspection', async () => {
    prisma.inspections.findFirst.mockResolvedValue({
      inspector_id: 'inspector',
      verification_status: 'PENDING',
    });

    await expect(
      service.review('inspector', 'p1', 'i1', review),
    ).rejects.toThrow(ForbiddenException);
  });

  it('stops anyone who changed an inspection from reviewing it', async () => {
    prisma.inspections.findFirst.mockResolvedValue({
      inspector_id: 'inspector',
      verification_status: 'PENDING',
    });
    prisma.audit_logs.count.mockResolvedValue(1);

    await expect(service.review('editor', 'p1', 'i1', review)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.audit_logs.count.mock.calls[0][0].where.user_id).toBe(
      'editor',
    );
    expect(prisma.inspections.update).not.toHaveBeenCalled();
  });

  it('lets someone who changed nothing review it', async () => {
    prisma.inspections.findFirst.mockResolvedValue({
      inspector_id: 'inspector',
      verification_status: 'PENDING',
    });
    prisma.audit_logs.count.mockResolvedValue(0);

    await service.review('reviewer', 'p1', 'i1', review);

    expect(prisma.inspections.update).toHaveBeenCalled();
  });

  it('keeps an earlier decision', async () => {
    prisma.inspections.findFirst.mockResolvedValue({
      inspector_id: 'inspector',
      verification_status: 'NEEDS_FOLLOW_UP',
    });

    await expect(service.review('lead', 'p1', 'i1', review)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.inspections.update).not.toHaveBeenCalled();
  });

  it.each([
    ['inspector', 'PENDING', 0, true],
    ['inspector', 'REJECTED', 0, true],
    ['inspector', 'VERIFIED', 0, false],
    ['inspector', 'VERIFIED', 1, true],
    ['other', 'PENDING', 0, false],
    ['other', 'VERIFIED', 1, true],
  ])(
    'edit by %s of a %s inspection (update permission: %i) allowed: %s',
    async (userId, verification_status, granted, allowed) => {
      prisma.inspections.findFirst.mockResolvedValue({
        inspector_id: 'inspector',
        verification_status,
      });
      prisma.permissions.count.mockResolvedValue(granted);
      const edit = service.update(userId, 'p1', 'i1', { findings: 'new' });

      if (!allowed) {
        await expect(edit).rejects.toThrow(ForbiddenException);
        expect(prisma.inspections.update).not.toHaveBeenCalled();
        return;
      }

      await edit;
      expect(prisma.inspections.update.mock.calls[0][0].data).toMatchObject({
        findings: 'new',
        verification_status: 'PENDING',
        reviewed_by: null,
      });
    },
  );

  it('keeps an inspection that still has files', async () => {
    prisma.inspections.findFirst.mockResolvedValue({ id: 'i1' });
    prisma.project_media.count.mockResolvedValue(1);

    await expect(service.remove('lead', 'p1', 'i1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.inspections.delete).not.toHaveBeenCalled();
  });

  it('rejects a future inspection date', async () => {
    await expect(
      service.create('inspector', 'p1', {
        findings: 'ok',
        inspection_date: '2999-01-01T00:00:00Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([
    [{}, 0],
    [{ latitude: 5.6, longitude: -0.2 }, 0],
    [{ latitude: 5.6 }, 1],
    [{ latitude: 95, longitude: 0 }, 1],
  ])('validates coordinates %j: %i error(s)', async (coordinates, count) => {
    const dto = plainToInstance(CreateInspectionDto, {
      findings: 'ok',
      ...coordinates,
    });

    await expect(validate(dto)).resolves.toHaveLength(count);
  });
});
