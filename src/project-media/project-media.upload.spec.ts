import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { fakeAudit } from '../audit/audit.testing.js';
import { AuditService } from '../audit/audit.service.js';
import { snapshot } from '../audit/snapshot.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessGuard } from '../projects/project-access.guard.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { ProjectMediaController } from './project-media.controller.js';
import { ProjectMediaService } from './project-media.service.js';
import { UploadsStorageModule } from './uploads-storage.js';

const PROJECT = '11111111-1111-4111-8111-111111111111';
const MEDIA = '22222222-2222-4222-8222-222222222222';
const INSPECTION = '33333333-3333-4333-8333-333333333333';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(100, 1),
]);

// Real multipart requests and a real folder on disk; the database is faked
describe('project media uploads', () => {
  const root = mkdtempSync(join(tmpdir(), 'govtrack-uploads-'));
  const prisma = {
    project_media: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    inspections: { findFirst: vi.fn(), update: vi.fn() },
    permissions: { count: vi.fn() },
  };
  const access = { ensureAccess: vi.fn() };
  let app: INestApplication;

  // Every file under a kind's folder
  const stored = (folder: string) => {
    const path = join(root, folder);

    return existsSync(path)
      ? readdirSync(path, { recursive: true, withFileTypes: true }).filter(
          (entry) => entry.isFile(),
        )
      : [];
  };

  const upload = () =>
    request(app.getHttpServer()).post(`/projects/${PROJECT}/media`);

  beforeAll(async () => {
    process.env.UPLOADS_DIR = root;

    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        UploadsStorageModule,
      ],
      controllers: [ProjectMediaController],
      providers: [
        ProjectMediaService,
        ProjectAccessGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: ProjectAccessService, useValue: access },
        { provide: AuditService, useValue: fakeAudit(prisma) },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          context.switchToHttp().getRequest().user = { id: 'uploader' };
          return true;
        },
      })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.UPLOADS_DIR;
    rmSync(root, { recursive: true, force: true });
  });

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.project_media.create.mockImplementation(({ data }) => ({
      id: MEDIA,
      ...data,
      file_size_bytes: BigInt(data.file_size_bytes),
    }));
    rmSync(join(root, 'images'), { recursive: true, force: true });
  });

  it('stores the file, records its path and serves it back', async () => {
    const response = await upload()
      .field('caption', 'Foundation')
      .field('latitude', '5.6037')
      .field('longitude', '-0.187')
      .attach('file', PNG, 'site photo é.png')
      .expect(201);

    expect(response.body).toMatchObject({
      storage_provider: 'LOCAL',
      mime_type: 'image/png',
      file_type: 'IMAGE',
      media_category: 'OTHER',
      original_file_name: 'site photo é.png',
      file_size_bytes: PNG.length,
      latitude: 5.6037,
    });
    expect(response.body.storage_key).toMatch(
      new RegExp(`^images/${PROJECT}/[0-9a-f-]{36}\\.png$`),
    );
    expect(existsSync(join(root, response.body.storage_key))).toBe(true);

    prisma.project_media.findFirst.mockResolvedValue(response.body);
    const url = `/projects/${PROJECT}/media/${MEDIA}/file`;

    const file = await request(app.getHttpServer()).get(url).expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.body).toEqual(PNG);

    const part = await request(app.getHttpServer())
      .get(url)
      .set('Range', 'bytes=0-7')
      .expect(206);
    expect(part.body).toEqual(PNG.subarray(0, 8));
  });

  it('refuses a disallowed type, whatever the client claims', async () => {
    await upload()
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(415);

    expect(stored('images')).toHaveLength(0);
    expect(prisma.project_media.create).not.toHaveBeenCalled();
  });

  it('writes nothing for a project the user cannot reach', async () => {
    access.ensureAccess.mockRejectedValue(new NotFoundException());

    await upload().attach('file', PNG, 'a.png').expect(404);

    expect(stored('images')).toHaveLength(0);
  });

  it.each([
    ['an invalid field', 'media_category', 'SELFIE', 400],
    ['a blank coordinate', 'latitude', '', 400],
    ['an unknown inspection', 'inspection_id', INSPECTION, 404],
  ])('removes the file after %s', async (_, field, value, status) => {
    await upload()
      .field(field, value)
      .attach('file', PNG, 'a.png')
      .expect(status);

    // After a validation failure Nest removes the file once it has responded
    await vi.waitFor(() => expect(stored('images')).toHaveLength(0));
  });

  it('removes the file when the record cannot be saved', async () => {
    prisma.project_media.create.mockRejectedValue(new Error('database down'));

    await upload().attach('file', PNG, 'a.png').expect(500);

    expect(stored('images')).toHaveLength(0);
  });

  it('deletes the record and the file, and reopens the inspection', async () => {
    const { body } = await upload().attach('file', PNG, 'a.png').expect(201);
    const record = { ...body, inspection_id: INSPECTION };
    prisma.project_media.findFirst.mockResolvedValue(record);
    prisma.project_media.delete.mockResolvedValue(record);

    await request(app.getHttpServer())
      .delete(`/projects/${PROJECT}/media/${MEDIA}`)
      .expect(200);

    expect(stored('images')).toHaveLength(0);
    expect(prisma.inspections.update.mock.calls[0][0].data).toMatchObject({
      verification_status: 'PENDING',
    });
  });

  it('lets only the uploader or a permitted user edit details', async () => {
    const record = { id: MEDIA, uploaded_by: 'someone', file_size_bytes: 1n };
    prisma.project_media.findFirst.mockResolvedValue(record);
    prisma.project_media.update.mockResolvedValue(record);
    const edit = () =>
      request(app.getHttpServer())
        .patch(`/projects/${PROJECT}/media/${MEDIA}`)
        .send({ caption: 'Roof' });

    prisma.permissions.count.mockResolvedValue(0);
    await edit().expect(403);

    prisma.permissions.count.mockResolvedValue(1);
    await edit().expect(200);
  });

  it.each(['patch', 'delete'] as const)(
    'will not %s a file chosen for publication',
    async (method) => {
      prisma.project_media.findFirst.mockResolvedValue({
        id: MEDIA,
        uploaded_by: 'uploader',
        visibility: 'PUBLIC',
      });

      await request(app.getHttpServer())
        [method](`/projects/${PROJECT}/media/${MEDIA}`)
        .send({ caption: 'Changed' })
        .expect(409);

      expect(prisma.project_media.update).not.toHaveBeenCalled();
      expect(prisma.project_media.delete).not.toHaveBeenCalled();
    },
  );

  it('requires a file', async () => {
    await upload().field('caption', 'nothing attached').expect(400);
  });

  it('keeps file sizes readable in audit snapshots', () => {
    expect(snapshot({ file_size_bytes: 12n })).toEqual({
      file_size_bytes: '12',
    });
  });
});
