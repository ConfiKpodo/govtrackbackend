import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { ProjectIssuesService } from './project-issues.service.js';

describe('ProjectIssuesService', () => {
  const prisma = {
    project_issues: { findFirst: vi.fn(), update: vi.fn() },
    users: { findUnique: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const service = new ProjectIssuesService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );
  const issue = (fields: object) =>
    prisma.project_issues.findFirst.mockResolvedValue({ id: 'i1', ...fields });

  beforeEach(() => vi.resetAllMocks());

  it('lets only the assignee work on an issue', async () => {
    issue({ status: 'OPEN', assigned_to: 'someone' });

    await expect(
      service.progress('other', 'p1', 'i1', { status: 'IN_PROGRESS' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('records who resolved an issue', async () => {
    issue({ status: 'IN_PROGRESS', assigned_to: 'fixer' });

    await service.progress('fixer', 'p1', 'i1', {
      status: 'RESOLVED',
      notes: 'Culvert replaced',
    });

    expect(prisma.project_issues.update.mock.calls[0][0].data).toMatchObject({
      status: 'RESOLVED',
      resolved_by: 'fixer',
      resolution_notes: 'Culvert replaced',
    });
  });

  it('needs someone other than the resolver to close it', async () => {
    issue({ status: 'RESOLVED', resolved_by: 'fixer' });

    await expect(
      service.closure('fixer', 'p1', 'i1', { decision: 'CLOSED' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('only closes resolved issues', async () => {
    issue({ status: 'OPEN' });

    await expect(
      service.closure('lead', 'p1', 'i1', { decision: 'CLOSED' }),
    ).rejects.toThrow(ConflictException);
  });

  it('clears the resolution when reopening', async () => {
    issue({ status: 'CLOSED', resolved_by: 'fixer' });

    await service.closure('lead', 'p1', 'i1', {
      decision: 'REOPENED',
      reason: 'Flooding again',
    });

    expect(prisma.project_issues.update.mock.calls[0][0].data).toMatchObject({
      status: 'OPEN',
      resolved_by: null,
      resolved_at: null,
    });
  });

  it('will not assign someone who cannot see the project', async () => {
    issue({ status: 'OPEN', assigned_to: null });
    prisma.users.findUnique.mockResolvedValue({ is_active: true });
    access.ensureAccess.mockImplementation(async (userId: string) => {
      if (userId === 'outsider') throw new NotFoundException();
    });

    await expect(
      service.update('lead', 'p1', 'i1', { assigned_to: 'outsider' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.project_issues.update).not.toHaveBeenCalled();
  });
});
