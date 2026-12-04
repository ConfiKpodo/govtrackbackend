import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectAccessService } from './project-access.service.js';

describe('ProjectAccessService', () => {
  const prisma = {
    permissions: { findMany: vi.fn() },
    users: { findUnique: vi.fn() },
    projects: { findFirst: vi.fn() },
  };
  const service = new ProjectAccessService(prisma as never);
  const own = [
    { created_by: 'u1' },
    { project_assignments: { some: { user_id: 'u1', is_active: true } } },
  ];

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.users.findUnique.mockResolvedValue({ ministry_id: 'm1' });
  });

  it('limits users to projects they created or are assigned to', async () => {
    prisma.permissions.findMany.mockResolvedValue([]);

    await expect(service.scope('u1')).resolves.toEqual({ OR: own });
  });

  it('adds the ministry with projects.access_ministry', async () => {
    prisma.permissions.findMany.mockResolvedValue([
      { name: 'projects.access_ministry' },
    ]);

    await expect(service.scope('u1')).resolves.toEqual({
      OR: [...own, { ministry_id: 'm1' }],
    });
  });

  it('does not restrict users with projects.access_all', async () => {
    prisma.permissions.findMany.mockResolvedValue([
      { name: 'projects.access_all' },
    ]);

    await expect(service.scope('u1')).resolves.toEqual({});
  });

  it('hides projects outside the scope', async () => {
    prisma.permissions.findMany.mockResolvedValue([]);
    prisma.projects.findFirst.mockResolvedValue(null);

    await expect(service.ensureAccess('u1', 'p1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('keeps users without access_all to their own ministry', async () => {
    prisma.permissions.findMany.mockResolvedValue([]);

    await expect(service.canUseMinistry('u1', 'm1')).resolves.toBe(true);
    await expect(service.canUseMinistry('u1', 'm2')).resolves.toBe(false);
  });
});
