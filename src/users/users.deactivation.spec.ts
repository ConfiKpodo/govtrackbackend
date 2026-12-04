import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { UsersService } from './users.service.js';

describe('UsersService deactivation', () => {
  const prisma = {
    users: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
  };
  const service = new UsersService(prisma as never, fakeAudit(prisma));

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.users.findUnique.mockResolvedValue({ id: 'u1', is_active: true });
    prisma.users.update.mockResolvedValue({ id: 'u1', is_active: false });
  });

  it('deactivates instead of deleting', async () => {
    await service.remove('u1', 'admin');

    expect(prisma.users.delete).not.toHaveBeenCalled();
    expect(prisma.users.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { is_active: false, updated_at: expect.any(Date) },
      }),
    );
  });

  it('does not let users deactivate themselves', async () => {
    await expect(service.remove('u1', 'u1')).rejects.toThrow(ConflictException);
    await expect(
      service.update('u1', { is_active: false }, 'u1'),
    ).rejects.toThrow(ConflictException);
    expect(prisma.users.update).not.toHaveBeenCalled();
  });
});
