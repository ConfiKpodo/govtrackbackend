import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { PublicationsService } from './publications.service.js';

describe('PublicationsService', () => {
  const prisma = {
    publications: { findUnique: vi.fn(), update: vi.fn() },
    publication_reviews: { create: vi.fn() },
    project_media: { findMany: vi.fn(), updateMany: vi.fn() },
    audit_logs: { count: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  const copies = { ensure: vi.fn() };
  const service = new PublicationsService(
    prisma as never,
    access as never,
    fakeAudit(prisma),
    copies as never,
  );
  const publication = (publication_status: string, fields: object = {}) =>
    prisma.publications.findUnique.mockResolvedValue({
      id: 'pub',
      publication_status,
      submitted_by: 'author',
      ...fields,
    });
  const written = () => prisma.publications.update.mock.calls[0][0].data;
  const approve = { decision: 'APPROVED' };

  beforeEach(() => vi.resetAllMocks());

  it.each(['author', 'earlier editor'])(
    'stops the %s reviewing',
    async (who) => {
      publication('PENDING_REVIEW');
      prisma.audit_logs.count.mockResolvedValue(who === 'author' ? 0 : 1);

      await expect(service.review(who, 'p1', approve)).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.publications.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['APPROVED', 'APPROVED'],
    ['REJECTED', 'REJECTED'],
    ['NEEDS_REVISION', 'DRAFT'],
  ])('keeps a %s decision and moves to %s', async (decision, status) => {
    publication('PENDING_REVIEW');
    prisma.audit_logs.count.mockResolvedValue(0);

    await service.review('reviewer', 'p1', { decision, comments: 'Noted' });

    expect(written().publication_status).toBe(status);
    expect(
      prisma.publication_reviews.create.mock.calls[0][0].data,
    ).toMatchObject({ reviewer_id: 'reviewer', decision });
  });

  it.each(['DRAFT', 'PENDING_REVIEW', 'REJECTED'])(
    'will not publish a %s publication',
    async (status) => {
      publication(status);

      await expect(service.publish('lead', 'p1')).rejects.toThrow(
        ConflictException,
      );
    },
  );

  it.each(['PENDING_REVIEW', 'PUBLISHED'])(
    'freezes content while %s',
    async (status) => {
      publication(status);

      await expect(
        service.update('author', 'p1', { title: 'New' }),
      ).rejects.toThrow(ConflictException);
    },
  );

  it('withdraws approval when approved content is edited', async () => {
    publication('APPROVED');

    await service.update('author', 'p1', { title: 'New' });

    expect(written()).toMatchObject({
      publication_status: 'DRAFT',
      approved_by: null,
      approved_at: null,
    });
  });

  it('needs a summary before submission', async () => {
    publication('DRAFT', { public_summary: ' ' });

    await expect(service.submit('author', 'p1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['image/heic', 'IMAGE', false],
    ['video/webm', 'VIDEO', false],
    ['image/jpeg', 'IMAGE', true],
    ['application/pdf', 'DOCUMENT', true],
  ])(
    'choosing a %s file (%s) succeeds: %s',
    async (mime_type, file_type, ok) => {
      publication('DRAFT');
      prisma.project_media.findMany.mockResolvedValue([
        { id: 'm1', mime_type, file_type, storage_key: 'k', inspections: null },
      ]);
      const choice = service.selectMedia('author', 'p1', ['m1']);

      if (!ok) {
        await expect(choice).rejects.toThrow(ConflictException);
        return;
      }

      await choice;
      expect(copies.ensure).toHaveBeenCalledTimes(
        file_type === 'DOCUMENT' ? 0 : 1,
      );
    },
  );

  it('will not publish files from an unverified inspection', async () => {
    publication('DRAFT');
    prisma.project_media.findMany.mockResolvedValue([
      { id: 'm1', inspections: { verification_status: 'PENDING' } },
    ]);

    await expect(service.selectMedia('author', 'p1', ['m1'])).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.project_media.updateMany).not.toHaveBeenCalled();
  });
});
