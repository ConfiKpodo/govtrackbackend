import { posix } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { StorageDisk, type StoredUpload } from '@nestjs/storage';
import { type AuditEntry, AuditService } from '../audit/audit.service.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import { toPastTimestamp } from '../common/utils/timestamp.js';
import { userHasPermission } from '../common/utils/user-permissions.js';
import type { Prisma, project_media } from '../generated/prisma/client.js';
import { UNREVIEWED } from '../inspections/unreviewed.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { publicCopyKey } from '../public-media/public-copy.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { UpdateMediaDto } from './dto/update-media.dto.js';
import { UploadMediaDto } from './dto/upload-media.dto.js';
import { CONTENT_TYPES, type FileType, MEDIA_KINDS } from './media-types.js';

const DEFAULT_CATEGORIES: Record<FileType, string> = {
  IMAGE: 'OTHER',
  VIDEO: 'VIDEO',
  DOCUMENT: 'DOCUMENT',
};

// JSON cannot carry a BigInt, and file sizes are far below the safe limit
function present(media: project_media) {
  return { ...media, file_size_bytes: Number(media.file_size_bytes) };
}

@Injectable()
export class ProjectMediaService {
  private readonly logger = new Logger(ProjectMediaService.name);

  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
    private disk: StorageDisk,
  ) {}

  // GET PROJECT MEDIA
  async findAll(userId: string, projectId: string, inspectionId?: string) {
    await this.access.ensureAccess(userId, projectId);

    const media = await this.prisma.project_media.findMany({
      where: { project_id: projectId, inspection_id: inspectionId },
      orderBy: { created_at: 'desc' },
    });

    return media.map(present);
  }

  // GET ONE MEDIA RECORD
  async findOne(userId: string, projectId: string, id: string) {
    return present(await this.find(userId, projectId, id));
  }

  // RECORD AN UPLOADED FILE
  async create(
    userId: string,
    projectId: string,
    dto: UploadMediaDto,
    file?: StoredUpload,
  ) {
    if (!file) {
      throw new BadRequestException('A file is required in the "file" field');
    }

    // The file is already on disk, so it is removed if no record can be made
    try {
      return present(await this.record(userId, projectId, dto, file));
    } catch (error) {
      await this.disk.delete(file.key);
      throw error;
    }
  }

  // EDIT MEDIA DETAILS
  async update(
    userId: string,
    projectId: string,
    id: string,
    dto: UpdateMediaDto,
  ) {
    const media = await this.find(userId, projectId, id);

    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('There is nothing to change');
    }

    this.ensureNotPublic(media);
    await this.ensureEditable(userId, media);

    const capturedAt = toPastTimestamp(dto.captured_at, 'captured_at');

    const updated = await this.trackInternal(
      { action: 'UPDATE', entity: 'project_media', before: media },
      async (tx) => {
        await this.unreviewInspection(tx, media.inspection_id);

        return tx.project_media.update({
          where: { id, visibility: media.visibility },
          data: {
            media_category: dto.media_category ?? undefined,
            caption: dto.caption,
            captured_at: capturedAt,
            latitude: dto.latitude,
            longitude: dto.longitude,
          },
        });
      },
    );

    return present(updated);
  }

  // DELETE MEDIA AND ITS FILE
  async remove(userId: string, projectId: string, id: string) {
    const media = await this.find(userId, projectId, id);
    this.ensureNotPublic(media);

    const deleted = await this.trackInternal(
      {
        action: 'DELETE',
        entity: 'project_media',
        before: media,
        after: null,
      },
      async (tx) => {
        await this.unreviewInspection(tx, media.inspection_id);

        return tx.project_media.delete({
          where: { id, visibility: media.visibility },
        });
      },
    );

    // The file goes only once the record is gone: a leftover file is harmless,
    // a record without its file is not
    try {
      await this.disk.delete([
        media.storage_key,
        publicCopyKey(media.storage_key),
      ]);
    } catch (error) {
      this.logger.error(`Could not delete file ${media.storage_key}`, error);
    }

    return present(deleted);
  }

  // The record of the file to send
  async findFile(userId: string, projectId: string, id: string) {
    const media = await this.find(userId, projectId, id);

    return { key: media.storage_key, fileName: media.original_file_name };
  }

  // The uploader may edit their file unless it is evidence in a verified
  // inspection; users with project_media.update may edit any
  private async ensureEditable(userId: string, media: project_media) {
    if (media.uploaded_by === userId) {
      const verified =
        media.inspection_id &&
        (await this.prisma.inspections.findFirst({
          where: { id: media.inspection_id, verification_status: 'VERIFIED' },
        }));

      if (!verified) {
        return;
      }
    }

    if (
      !(await userHasPermission(this.prisma, userId, 'project_media.update'))
    ) {
      throw new ForbiddenException(
        'Editing this file requires project_media.update',
      );
    }
  }

  // A file chosen for publication is part of what was approved
  private ensureNotPublic(media: project_media) {
    if (media.visibility === 'PUBLIC') {
      throw new ConflictException(
        'Remove this file from the publication before changing it',
      );
    }
  }

  // Also refuses the change if the file was chosen for publication meanwhile
  private async trackInternal<T extends object>(
    entry: AuditEntry,
    write: (tx: Prisma.TransactionClient) => PromiseLike<T>,
  ) {
    try {
      return await this.audit.track(entry, write);
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(
          'The file was changed by someone else; reload and try again',
        );
      }

      throw error;
    }
  }

  private async unreviewInspection(
    tx: Prisma.TransactionClient,
    inspectionId: string | null,
  ) {
    if (inspectionId) {
      await tx.inspections.update({
        where: { id: inspectionId },
        data: UNREVIEWED,
      });
    }
  }

  private async find(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const media = await this.prisma.project_media.findFirst({
      where: { id, project_id: projectId },
    });

    if (!media) {
      throw new NotFoundException('Media not found for this project');
    }

    return media;
  }

  private async record(
    userId: string,
    projectId: string,
    dto: UploadMediaDto,
    file: StoredUpload,
  ) {
    await this.access.ensureAccess(userId, projectId);

    const { fileType } = CONTENT_TYPES[file.contentType];
    const { maxBytes } = MEDIA_KINDS[fileType];

    if (file.size > maxBytes) {
      throw new PayloadTooLargeException(
        `${fileType} files cannot exceed ${maxBytes / (1024 * 1024)} MB`,
      );
    }

    if (file.size === 0) {
      throw new BadRequestException('The file is empty');
    }

    if (dto.inspection_id) {
      await this.ensureOpenInspection(userId, projectId, dto.inspection_id);
    }

    const capturedAt = toPastTimestamp(dto.captured_at, 'captured_at');

    return this.audit.track(
      { action: 'UPLOAD', entity: 'project_media' },
      (tx) =>
        tx.project_media.create({
          data: {
            project_id: projectId,
            inspection_id: dto.inspection_id,
            uploaded_by: userId,
            original_file_name: posix.basename(file.originalname).slice(-255),
            storage_key: file.key,
            storage_provider: 'LOCAL',
            mime_type: file.contentType,
            file_type: fileType,
            file_size_bytes: file.size,
            media_category:
              dto.media_category ??
              (dto.inspection_id ? 'INSPECTION' : DEFAULT_CATEGORIES[fileType]),
            caption: dto.caption,
            captured_at: capturedAt,
            latitude: dto.latitude,
            longitude: dto.longitude,
          },
        }),
    );
  }

  // Evidence cannot be added to an inspection once it has been decided
  private async ensureOpenInspection(
    userId: string,
    projectId: string,
    inspectionId: string,
  ) {
    const inspection = await this.prisma.inspections.findFirst({
      where: { id: inspectionId, project_id: projectId },
    });

    if (!inspection) {
      throw new NotFoundException('Inspection not found for this project');
    }

    if (inspection.inspector_id !== userId) {
      throw new ForbiddenException(
        'Only the inspector can attach files to this inspection',
      );
    }

    if (inspection.verification_status !== 'PENDING') {
      throw new ConflictException('This inspection has already been reviewed');
    }
  }
}
