import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectAssignmentsService } from './project-assignments.service.js';
import { fakeAudit } from '../audit/audit.testing.js';

describe('ProjectAssignmentsService', () => {
  const prisma = {
    project_assignments: { findFirst: vi.fn(), update: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const service = new ProjectAssignmentsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
  );

  beforeEach(() => vi.resetAllMocks());

  it('ends an assignment without deleting it', async () => {
    prisma.project_assignments.findFirst.mockResolvedValue({ is_active: true });

    await service.remove('u1', 'p1', 'a1');

    expect(prisma.project_assignments.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { is_active: false } }),
    );
  });
});
