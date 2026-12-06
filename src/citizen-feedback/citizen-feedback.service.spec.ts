import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { snapshot } from '../audit/snapshot.js';
import { CitizenFeedbackService } from './citizen-feedback.service.js';
import { ModerateFeedbackDto } from './dto/moderate-feedback.dto.js';

describe('CitizenFeedbackService', () => {
  const prisma = {
    publications: { findFirst: vi.fn() },
    citizen_feedback: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const events = { emit: vi.fn() };
  const service = new CitizenFeedbackService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
    events as never,
  );
  const message = { subject: 'Road', message: 'Work has stopped' };

  beforeEach(() => vi.resetAllMocks());

  it('only accepts feedback on published projects', async () => {
    prisma.publications.findFirst.mockResolvedValue(null);

    await expect(service.submit('p1', message, undefined)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.citizen_feedback.create).not.toHaveBeenCalled();
  });

  it('stores nothing identifying an anonymous sender', async () => {
    prisma.publications.findFirst.mockResolvedValue({ id: 'pub' });
    prisma.citizen_feedback.create.mockResolvedValue({
      id: 'f1',
      status: 'NEW',
      message: 'secret',
    });

    const reply = await service.submit(
      'p1',
      {
        ...message,
        is_anonymous: true,
        citizen_name: 'Ama',
        citizen_email: 'ama@example.com',
      },
      'user',
    );

    expect(prisma.citizen_feedback.create.mock.calls[0][0].data).toMatchObject({
      submitted_by: null,
      citizen_name: null,
      citizen_email: null,
    });
    expect(reply).not.toHaveProperty('message');
  });

  it('will not move rejected feedback straight to resolved', async () => {
    prisma.citizen_feedback.findFirst.mockResolvedValue({ status: 'REJECTED' });

    await expect(
      service.moderate('mod', 'p1', 'f1', { status: 'RESOLVED' }),
    ).rejects.toThrow(ConflictException);
  });

  it.each([
    [{ status: 'RESPONDED' }, 1],
    [{ status: 'REJECTED' }, 1],
    [{ status: 'UNDER_REVIEW' }, 0],
  ])('validates %j: %i error(s)', async (body, count) => {
    await expect(
      validate(plainToInstance(ModerateFeedbackDto, body)),
    ).resolves.toHaveLength(count);
  });

  it('keeps contact details out of the audit log', () => {
    expect(
      snapshot({
        citizen_name: 'Ama',
        citizen_email: 'a@b.com',
        status: 'NEW',
      }),
    ).toEqual({ status: 'NEW' });
  });
});
