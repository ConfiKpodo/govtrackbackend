import { extname } from 'node:path';
import { Injectable, NotFoundException } from '@nestjs/common';
import { BudgetsService } from '../budgets/budgets.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MilestonesService } from '../milestones/milestones.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PublicCopyService } from '../public-media/public-copy.service.js';
import { canRemoveMetadata } from '../public-media/remove-metadata.js';
import { SearchProjectsDto } from './dto/search-projects.dto.js';

// Everything the public sees is named here. A column added to a table stays
// private until it is added to one of these lists
const named = { select: { id: true, name: true } } as const;

const PUBLICATION = {
  project_id: true,
  title: true,
  public_summary: true,
  published_at: true,
  projects: {
    select: {
      project_code: true,
      sector: true,
      origin_type: true,
      status: true,
      start_date: true,
      expected_end_date: true,
      actual_end_date: true,
      latitude: true,
      longitude: true,
      ministries: named,
      agencies: named,
      regions: named,
      districts: named,
    },
  },
} satisfies Prisma.publicationsSelect;

// A chosen file, unless it is evidence from an inspection no longer verified
const VISIBLE_MEDIA = {
  visibility: 'PUBLIC',
  OR: [
    { inspection_id: null },
    { inspections: { verification_status: 'VERIFIED' } },
  ],
} satisfies Prisma.project_mediaWhereInput;

type Published = Prisma.publicationsGetPayload<{ select: typeof PUBLICATION }>;

function present({ projects, ...publication }: Published) {
  const { ministries, agencies, regions, districts, ...project } = projects;

  return {
    ...publication,
    ...project,
    ministry: ministries,
    agency: agencies,
    region: regions,
    district: districts,
  };
}

@Injectable()
export class PublicPortalService {
  constructor(
    private prisma: PrismaService,
    private milestones: MilestonesService,
    private budgets: BudgetsService,
    private copies: PublicCopyService,
  ) {}

  // SEARCH PUBLISHED PROJECTS
  async search(query: SearchProjectsDto) {
    const where: Prisma.publicationsWhereInput = {
      publication_status: 'PUBLISHED',
      projects: {
        ministry_id: query.ministry_id,
        agency_id: query.agency_id,
        region_id: query.region_id,
        district_id: query.district_id,
        sector: query.sector,
        status: query.status,
      },
      OR: query.search
        ? [
            { title: { contains: query.search, mode: 'insensitive' } },
            {
              projects: {
                project_code: { contains: query.search, mode: 'insensitive' },
              },
            },
          ]
        : undefined,
    };

    const [rows, total] = await Promise.all([
      this.prisma.publications.findMany({
        where,
        select: PUBLICATION,
        orderBy: [{ published_at: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.publications.count({ where }),
    ]);

    return {
      data: rows.map(present),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  // ONE PUBLISHED PROJECT
  async findOne(projectId: string) {
    const publication = await this.prisma.publications.findFirst({
      where: { project_id: projectId, publication_status: 'PUBLISHED' },
      select: { ...PUBLICATION, public_description: true },
    });

    if (!publication) {
      throw new NotFoundException('Project not found');
    }

    const [progress, finances, media] = await Promise.all([
      this.milestones.officialProgress(projectId),
      this.budgets.figures(projectId),
      this.prisma.project_media.findMany({
        where: { project_id: projectId, ...VISIBLE_MEDIA },
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          media_category: true,
          file_type: true,
          mime_type: true,
          caption: true,
          captured_at: true,
        },
      }),
    ]);

    return {
      ...present(publication),
      public_description: publication.public_description,
      progress: {
        percentage: progress.progress,
        plan_complete: progress.plan_complete,
        milestones: progress.milestones.map(
          ({ title, status, weight, verified_progress }) => ({
            title,
            status,
            weight,
            verified_progress,
          }),
        ),
      },
      // Totals only: pending expenditure and single transactions stay internal
      finances: finances.totals.map((total) => ({
        currency: total.currency,
        approved_budget: total.approved_budget,
        released_funds: total.released_funds,
        approved_expenditure: total.approved_expenditure,
        paid_expenditure: total.paid_expenditure,
      })),
      media,
    };
  }

  // The stored path of what the public may download
  async findFile(projectId: string, mediaId: string) {
    const media = await this.prisma.project_media.findFirst({
      where: {
        id: mediaId,
        project_id: projectId,
        projects: { publications: { publication_status: 'PUBLISHED' } },
        ...VISIBLE_MEDIA,
      },
      select: {
        id: true,
        storage_key: true,
        file_type: true,
        mime_type: true,
      },
    });

    if (!media) {
      throw new NotFoundException('File not found');
    }

    let key = media.storage_key;

    // Photos and videos are only ever sent without their metadata
    if (media.file_type !== 'DOCUMENT') {
      if (!canRemoveMetadata(media.mime_type)) {
        throw new NotFoundException('File not found');
      }

      key = await this.copies.ensure(media.storage_key, media.mime_type);
    }

    // The uploader's file name is not public
    return {
      key,
      fileName: `${media.id}${extname(media.storage_key)}`,
    };
  }
}
