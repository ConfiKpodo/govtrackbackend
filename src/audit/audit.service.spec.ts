import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { defer, firstValueFrom } from 'rxjs';
import { AuditContextInterceptor, auditContext } from './audit-context.js';
import { AuditService } from './audit.service.js';
import { snapshot } from './snapshot.js';

describe('snapshot', () => {
  it('drops secrets and relations, and serialises dates', () => {
    expect(
      snapshot({
        id: 'u1',
        password_hash: 'x',
        phone: '1',
        code: null,
        created_at: new Date('2026-01-01T00:00:00Z'),
        roles: { id: 'r1' },
      }),
    ).toEqual({ id: 'u1', code: null, created_at: '2026-01-01T00:00:00.000Z' });
  });
});

describe('AuditService', () => {
  const tx = { audit_logs: { create: vi.fn() } };
  const prisma = {
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
  };
  const events = { emit: vi.fn() };
  const service = new AuditService(prisma as never, events as never);
  const entry = { action: 'UPDATE', entity: 'ministries' };

  beforeEach(() => vi.resetAllMocks());

  it('records the actor with old and new values', async () => {
    await auditContext.run({ userId: 'u1', ipAddress: '::1' }, () =>
      service.track({ ...entry, before: { name: 'Old' } }, async () => ({
        id: 'm1',
        name: 'New',
      })),
    );

    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'u1',
        ip_address: '::1',
        entity_id: 'm1',
        old_values: { name: 'Old' },
        new_values: { id: 'm1', name: 'New' },
      }),
    });
  });

  it('stores a note with the new values', async () => {
    await service.track(
      { ...entry, note: { reason: 'revised' } },
      async () => ({
        id: 'm1',
      }),
    );

    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        new_values: { id: 'm1', reason: 'revised' },
      }),
    });
  });

  it('records nothing when the write fails', async () => {
    await expect(
      service.track(entry, () => Promise.reject(new Error('failed'))),
    ).rejects.toThrow('failed');
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('fails the change when it cannot be recorded', async () => {
    tx.audit_logs.create.mockRejectedValue(new Error('no audit'));

    await expect(
      service.track(entry, async () => ({ id: 'm1' })),
    ).rejects.toThrow('no audit');
  });
});

describe('AuditContextInterceptor', () => {
  it('carries the actor through asynchronous handlers', async () => {
    const request = {
      user: { id: 'u1' },
      ip: 'fe80::1%eth0',
      headers: { 'user-agent': 'test' },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const handle = () =>
      defer(async () => {
        await Promise.resolve();
        return auditContext.getStore();
      });

    await expect(
      firstValueFrom(
        new AuditContextInterceptor().intercept(context, { handle }),
      ),
    ).resolves.toEqual({
      userId: 'u1',
      ipAddress: 'fe80::1',
      userAgent: 'test',
    });
  });
});
