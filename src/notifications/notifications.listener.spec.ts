import { NotFoundException } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { NotificationsListener } from './notifications.listener.js';

describe('notifications', () => {
  const tx = { audit_logs: { create: vi.fn() } };
  const prisma = {
    $transaction: vi.fn(),
    projects: { findUnique: vi.fn() },
    milestones: { findUnique: vi.fn() },
    notifications: { createMany: vi.fn() },
  };
  const access = { ensureAccess: vi.fn(), usersWithAccess: vi.fn() };
  const listener = new NotificationsListener(prisma as never, access as never);
  const sent = () =>
    prisma.notifications.createMany.mock.calls[0][0].data.map(
      (row: { user_id: string }) => row.user_id,
    );

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation((run) => run(tx));
    prisma.projects.findUnique.mockResolvedValue({
      id: 'p1',
      project_code: 'GH-1',
      title: 'Road',
    });
  });

  it('asks reviewers, but not the person who submitted', async () => {
    access.usersWithAccess.mockResolvedValue(['me', 'reviewer']);

    await listener.handle({
      action: 'SUBMIT',
      entity: 'inspections',
      record: { project_id: 'p1' },
      actorId: 'me',
    });

    expect(access.usersWithAccess).toHaveBeenCalledWith(
      'p1',
      'inspections.review',
    );
    expect(sent()).toEqual(['reviewer']);
  });

  it('finds the project of a milestone update', async () => {
    prisma.milestones.findUnique.mockResolvedValue({ project_id: 'p1' });

    await listener.handle({
      action: 'VERIFY',
      entity: 'milestone_updates',
      record: { milestone_id: 'm1', submitted_by: 'author' },
      actorId: 'lead',
    });

    expect(sent()).toEqual(['author']);
  });

  it('tells nobody who has lost access', async () => {
    access.ensureAccess.mockRejectedValue(new NotFoundException());

    await listener.handle({
      action: 'APPROVE',
      entity: 'publications',
      record: { project_id: 'p1', submitted_by: 'former' },
    });

    expect(prisma.notifications.createMany).not.toHaveBeenCalled();
  });

  it.each([
    ['assigned', 'someone', 1],
    ['edited without reassigning', 'fixer', 0],
  ])('an issue %s: %s -> %i', async (_, previous, count) => {
    await listener.handle({
      action: 'UPDATE',
      entity: 'project_issues',
      record: { project_id: 'p1', assigned_to: 'fixer' },
      before: { assigned_to: previous },
    });

    expect(prisma.notifications.createMany).toHaveBeenCalledTimes(count);
  });

  // Through the real event emitter, from an audited write to the notification
  it('is triggered by a committed change and cannot fail it', async () => {
    const module = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        AuditService,
        NotificationsListener,
        { provide: PrismaService, useValue: prisma },
        { provide: ProjectAccessService, useValue: access },
      ],
    }).compile();
    await module.init();
    access.usersWithAccess.mockResolvedValue(['reviewer']);
    prisma.notifications.createMany.mockRejectedValue(new Error('down'));
    expect(module.get(EventEmitter2)).toBeDefined();

    await expect(
      module
        .get(AuditService)
        .track({ action: 'SUBMIT', entity: 'inspections' }, async () => ({
          id: 'i1',
          project_id: 'p1',
        })),
    ).resolves.toMatchObject({ id: 'i1' });

    await vi.waitFor(() =>
      expect(prisma.notifications.createMany).toHaveBeenCalled(),
    );
    await module.close();
  });
});
