import { NotFoundException, ValidationPipe } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchProjectsDto } from './dto/search-projects.dto.js';
import { PublicPortalService } from './public-portal.service.js';

describe('PublicPortalService', () => {
  const prisma = {
    publications: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
    project_media: { findMany: vi.fn(), findFirst: vi.fn() },
  };
  const copies = { ensure: vi.fn() };
  const service = new PublicPortalService(
    prisma as never,
    {} as never,
    {} as never,
    copies as never,
  );
  const parse = (query: object) =>
    new ValidationPipe({ transform: true, whitelist: true }).transform(query, {
      type: 'query',
      metatype: SearchProjectsDto,
    });

  beforeEach(() => vi.resetAllMocks());

  it('only ever searches published records', async () => {
    prisma.publications.findMany.mockResolvedValue([]);

    await service.search(await parse({ search: 'road', page: '3' }));

    const query = prisma.publications.findMany.mock.calls[0][0];
    expect(query.where.publication_status).toBe('PUBLISHED');
    expect(query.skip).toBe(40);
  });

  it('hides an unpublished project', async () => {
    prisma.publications.findFirst.mockResolvedValue(null);

    await expect(service.findOne('p1')).rejects.toThrow(NotFoundException);
  });

  it('serves only chosen files of published projects', async () => {
    prisma.project_media.findFirst.mockResolvedValue(null);

    await expect(service.findFile('p1', 'm1')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.project_media.findFirst.mock.calls[0][0].where).toMatchObject(
      {
        visibility: 'PUBLIC',
        projects: { publications: { publication_status: 'PUBLISHED' } },
      },
    );
  });

  it('sends the cleaned copy of a photo, never the upload', async () => {
    prisma.project_media.findFirst.mockResolvedValue({
      id: 'm1',
      storage_key: 'images/p1/a.jpg',
      file_type: 'IMAGE',
      mime_type: 'image/jpeg',
    });
    copies.ensure.mockResolvedValue('public/images/p1/a.jpg');

    await expect(service.findFile('p1', 'm1')).resolves.toEqual({
      key: 'public/images/p1/a.jpg',
      fileName: 'm1.jpg',
    });
  });

  it.each([{ limit: '1000' }, { page: '0' }])('refuses %j', async (query) => {
    await expect(parse(query)).rejects.toThrow();
  });
});
