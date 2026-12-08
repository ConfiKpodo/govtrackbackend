import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import type { Prisma, publications } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PublicCopyService } from '../public-media/public-copy.service.js';
import { canRemoveMetadata } from '../public-media/remove-metadata.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreatePublicationDto } from './dto/create-publication.dto.js';
import { ReviewPublicationDto } from './dto/review-publication.dto.js';
import { UpdatePublicationDto } from './dto/update-publication.dto.js';

// Content cannot change while it is being reviewed or while it is public
const EDITABLE = ['DRAFT', 'REJECTED', 'APPROVED', 'UNPUBLISHED'];

// Changed content has not been approved by anyone
const AS_DRAFT = {
  publication_status: 'DRAFT',
  approved_by: null,
  approved_at: null,
  rejection_reason: null,
};

const AUTHORING = ['CREATE', 'UPDATE', 'SELECT_MEDIA', 'SUBMIT'];

const REVIEW_ACTIONS: Record<string, string> = {
  APPROVED: 'APPROVE',
  REJECTED: 'REJECT',
  NEEDS_REVISION: 'REQUEST_REVISION',
};

@Injectable()
export class PublicationsService {
  private readonly logger = new Logger(PublicationsService.name);

  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
    private copies: PublicCopyService,
  ) {}

  // GET THE PROJECT'S PUBLICATION, ITS REVIEWS AND CHOSEN FILES
  async findOne(userId: string, projectId: string) {
    const publication = await this.find(userId, projectId);

    const [reviews, media] = await Promise.all([
      this.prisma.publication_reviews.findMany({
        where: { publication_id: publication.id },
        orderBy: { reviewed_at: 'desc' },
      }),
      this.prisma.project_media.findMany({
        where: { project_id: projectId, visibility: 'PUBLIC' },
        select: { id: true, file_type: true, caption: true },
        orderBy: { created_at: 'desc' },
      }),
    ]);

    return { ...publication, reviews, media };
  }

  // CREATE DRAFT
  async create(userId: string, projectId: string, dto: CreatePublicationDto) {
    await this.access.ensureAccess(userId, projectId);

    const existing = await this.prisma.publications.findUnique({
      where: { project_id: projectId },
    });

    if (existing) {
      throw new ConflictException('This project already has a publication');
    }

    return this.audit.track(
      { action: 'CREATE', entity: 'publications' },
      (tx) =>
        tx.publications.create({
          data: {
            project_id: projectId,
            title: dto.title,
            public_summary: dto.public_summary,
            public_description: dto.public_description,
            submitted_by: userId,
          },
        }),
    );
  }

  // EDIT CONTENT
  async update(userId: string, projectId: string, dto: UpdatePublicationDto) {
    const publication = await this.find(userId, projectId);

    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('There is nothing to change');
    }

    this.ensureStatus(publication, EDITABLE, 'edited');

    return this.transition('UPDATE', publication, {
      title: dto.title,
      public_summary: dto.public_summary,
      public_description: dto.public_description,
      ...AS_DRAFT,
    });
  }

  // CHOOSE WHICH FILES ARE SHOWN PUBLICLY
  async selectMedia(userId: string, projectId: string, mediaIds: string[]) {
    const publication = await this.find(userId, projectId);
    this.ensureStatus(publication, EDITABLE, 'edited');
    await this.ensurePublishable(projectId, mediaIds);

    return this.transition(
      'SELECT_MEDIA',
      publication,
      AS_DRAFT,
      { media_ids: mediaIds.join(',') },
      async (tx) => {
        await tx.project_media.updateMany({
          where: { project_id: projectId, visibility: 'PUBLIC' },
          data: { visibility: 'INTERNAL' },
        });
        await tx.project_media.updateMany({
          where: { project_id: projectId, id: { in: mediaIds } },
          data: { visibility: 'PUBLIC' },
        });
      },
    );
  }

  // SUBMIT FOR REVIEW
  async submit(userId: string, projectId: string) {
    const publication = await this.find(userId, projectId);
    this.ensureStatus(publication, ['DRAFT'], 'submitted');

    if (!publication.public_summary?.trim()) {
      throw new BadRequestException('Add a public_summary before submitting');
    }

    return this.transition('SUBMIT', publication, {
      publication_status: 'PENDING_REVIEW',
      submitted_by: userId,
      submitted_at: new Date(),
      rejection_reason: null,
    });
  }

  // REVIEW (every decision is kept in publication_reviews)
  async review(userId: string, projectId: string, dto: ReviewPublicationDto) {
    const publication = await this.find(userId, projectId);
    this.ensureStatus(publication, ['PENDING_REVIEW'], 'reviewed');

    if (
      publication.submitted_by === userId ||
      (await this.hasAuthored(userId, publication.id))
    ) {
      throw new ForbiddenException(
        'You cannot review a publication you have worked on',
      );
    }

    const approved = dto.decision === 'APPROVED';
    const data = approved
      ? {
          publication_status: 'APPROVED',
          approved_by: userId,
          approved_at: new Date(),
        }
      : {
          publication_status:
            dto.decision === 'REJECTED' ? 'REJECTED' : 'DRAFT',
          rejection_reason: dto.comments,
        };

    return this.transition(
      REVIEW_ACTIONS[dto.decision],
      publication,
      data,
      undefined,
      async (tx) => {
        await tx.publication_reviews.create({
          data: {
            publication_id: publication.id,
            reviewer_id: userId,
            decision: dto.decision,
            comments: dto.comments,
          },
        });
      },
    );
  }

  // MAKE PUBLIC
  async publish(userId: string, projectId: string) {
    const publication = await this.find(userId, projectId);
    this.ensureStatus(publication, ['APPROVED', 'UNPUBLISHED'], 'published');

    return this.transition('PUBLISH', publication, {
      publication_status: 'PUBLISHED',
      published_at: new Date(),
    });
  }

  // WITHDRAW FROM THE PUBLIC (approval and history are kept)
  async unpublish(userId: string, projectId: string, reason: string) {
    const publication = await this.find(userId, projectId);
    this.ensureStatus(publication, ['PUBLISHED'], 'unpublished');

    return this.transition(
      'UNPUBLISH',
      publication,
      { publication_status: 'UNPUBLISHED', unpublished_at: new Date() },
      { reason },
    );
  }

  private async find(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    const publication = await this.prisma.publications.findUnique({
      where: { project_id: projectId },
    });

    if (!publication) {
      throw new NotFoundException('This project has no publication');
    }

    return publication;
  }

  private ensureStatus(
    publication: publications,
    allowed: string[],
    verb: string,
  ) {
    if (!allowed.includes(publication.publication_status)) {
      throw new ConflictException(
        `A publication that is ${publication.publication_status} cannot be ${verb}`,
      );
    }
  }

  // Files attached to an inspection are shown only once it is verified
  private async ensurePublishable(projectId: string, mediaIds: string[]) {
    const media = await this.prisma.project_media.findMany({
      where: { project_id: projectId, id: { in: mediaIds } },
      select: {
        id: true,
        file_type: true,
        mime_type: true,
        storage_key: true,
        inspections: { select: { verification_status: true } },
      },
    });

    if (media.length !== mediaIds.length) {
      throw new NotFoundException('Some files do not belong to this project');
    }

    if (
      media.some(
        (file) =>
          file.inspections &&
          file.inspections.verification_status !== 'VERIFIED',
      )
    ) {
      throw new ConflictException(
        'Files from an inspection can be published only once it is verified',
      );
    }

    await this.prepareCopies(media);
  }

  // Photos and videos are cleaned now, so that a file that cannot be cleaned is
  // refused here and not discovered by the public. Documents are shared as they
  // are
  private async prepareCopies(
    media: { file_type: string; mime_type: string; storage_key: string }[],
  ) {
    const visual = media.filter((file) => file.file_type !== 'DOCUMENT');

    if (visual.some((file) => !canRemoveMetadata(file.mime_type))) {
      throw new ConflictException(
        'HEIC photos and WebM videos cannot be published; upload a JPEG or MP4',
      );
    }

    // One at a time, as videos are held in memory while being cleaned
    for (const file of visual) {
      try {
        await this.copies.ensure(file.storage_key, file.mime_type);
      } catch (error) {
        this.logger.warn(`Could not clean ${file.storage_key}: ${error}`);
        throw new ConflictException(
          'A file could not be prepared for publication; it may be damaged',
        );
      }
    }
  }

  private async hasAuthored(userId: string, publicationId: string) {
    const entries = await this.prisma.audit_logs.count({
      where: {
        user_id: userId,
        entity_type: 'publications',
        entity_id: publicationId,
        action: { in: AUTHORING },
      },
    });

    return entries > 0;
  }

  private async transition(
    action: string,
    publication: publications,
    data: Prisma.publicationsUncheckedUpdateInput,
    note?: Record<string, string>,
    also?: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    try {
      return await this.audit.track(
        { action, entity: 'publications', before: publication, note },
        async (tx) => {
          const updated = await tx.publications.update({
            // Rejects the change if someone else moved the publication first
            where: {
              id: publication.id,
              publication_status: publication.publication_status,
            },
            data: { ...data, updated_at: new Date() },
          });

          await also?.(tx);
          return updated;
        },
      );
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(
          'The publication was changed by someone else; reload and try again',
        );
      }

      throw error;
    }
  }
}
