import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ensureDateOrder, toDate } from '../common/utils/date.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { FindProjectsDto } from './dto/find-projects.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { ProjectAccessService } from './project-access.service.js';
import { AuditService } from '../audit/audit.service.js';

interface Location {
  ministry_id: string;
  agency_id?: string | null;
  region_id: string;
  district_id?: string | null;
}

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECTS THE USER CAN REACH
  async findAll(userId: string, query: FindProjectsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const filters: Prisma.projectsWhereInput = {
      status: query.status,
      origin_type: query.origin_type,
      sector: query.sector,
      ministry_id: query.ministry_id,
      agency_id: query.agency_id,
      region_id: query.region_id,
      district_id: query.district_id,
    };

    if (query.search) {
      filters.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { project_code: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    // AND keeps the search from widening the user's scope
    const where: Prisma.projectsWhereInput = {
      AND: [await this.access.scope(userId), filters],
    };

    const [data, total] = await Promise.all([
      this.prisma.projects.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.projects.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  // GET ONE PROJECT
  async findOne(userId: string, id: string) {
    await this.access.ensureAccess(userId, id);

    return this.prisma.projects.findUnique({
      where: { id },
      include: {
        ministries: true,
        agencies: true,
        regions: true,
        districts: true,
      },
    });
  }

  // CREATE PROJECT
  async create(userId: string, dto: CreateProjectDto) {
    await this.ensureMinistryAllowed(userId, dto.ministry_id);
    await this.ensureActiveMinistry(dto.ministry_id);

    if (dto.agency_id) {
      await this.ensureAgency(dto.agency_id, dto.ministry_id, true);
    }

    await this.ensureLocation(dto);

    const dates = {
      start_date: toDate(dto.start_date),
      expected_end_date: toDate(dto.expected_end_date),
      actual_end_date: toDate(dto.actual_end_date),
    };
    this.ensureDates(dates);

    await this.ensureUniqueCode(dto.project_code);

    return this.audit.track({ action: 'CREATE', entity: 'projects' }, (tx) =>
      tx.projects.create({
        data: {
          project_code: dto.project_code,
          title: dto.title,
          description: dto.description,
          objectives: dto.objectives,
          sector: dto.sector,
          ministry_id: dto.ministry_id,
          agency_id: dto.agency_id,
          region_id: dto.region_id,
          district_id: dto.district_id,
          location_description: dto.location_description,
          latitude: dto.latitude,
          longitude: dto.longitude,
          origin_type: dto.origin_type,
          status: dto.status,
          ...dates,
          // Always the authenticated user, never taken from the request body
          created_by: userId,
        },
      }),
    );
  }

  // UPDATE PROJECT
  async update(userId: string, id: string, dto: UpdateProjectDto) {
    const project = await this.access.ensureAccess(userId, id);

    const location: Location = {
      ministry_id: dto.ministry_id ?? project.ministry_id,
      agency_id:
        dto.agency_id !== undefined ? dto.agency_id : project.agency_id,
      region_id: dto.region_id ?? project.region_id,
      district_id:
        dto.district_id !== undefined ? dto.district_id : project.district_id,
    };

    const ministryChanged = location.ministry_id !== project.ministry_id;
    const agencyChanged = location.agency_id !== project.agency_id;

    if (ministryChanged) {
      await this.ensureMinistryAllowed(userId, location.ministry_id);
      await this.ensureActiveMinistry(location.ministry_id);
    }

    if (location.agency_id && (ministryChanged || agencyChanged)) {
      await this.ensureAgency(
        location.agency_id,
        location.ministry_id,
        agencyChanged,
      );
    }

    if (
      location.region_id !== project.region_id ||
      location.district_id !== project.district_id
    ) {
      await this.ensureLocation(location);
    }

    const dates = {
      start_date: toDate(dto.start_date),
      expected_end_date: toDate(dto.expected_end_date),
      actual_end_date: toDate(dto.actual_end_date),
    };
    // undefined means "keep the stored value"; null means "clear it"
    const merged = (next: Date | null | undefined, current: Date | null) =>
      next === undefined ? current : next;

    this.ensureDates({
      start_date: merged(dates.start_date, project.start_date),
      expected_end_date: merged(
        dates.expected_end_date,
        project.expected_end_date,
      ),
      actual_end_date: merged(dates.actual_end_date, project.actual_end_date),
    });

    if (dto.project_code && dto.project_code !== project.project_code) {
      await this.ensureUniqueCode(dto.project_code);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'projects', before: project },
      (tx) =>
        tx.projects.update({
          where: { id },
          data: {
            project_code: dto.project_code,
            title: dto.title,
            description: dto.description,
            objectives: dto.objectives,
            sector: dto.sector,
            ministry_id: dto.ministry_id,
            agency_id: dto.agency_id,
            region_id: dto.region_id,
            district_id: dto.district_id,
            location_description: dto.location_description,
            latitude: dto.latitude,
            longitude: dto.longitude,
            origin_type: dto.origin_type,
            status: dto.status,
            ...dates,
            updated_at: new Date(),
          },
        }),
    );
  }

  private async ensureMinistryAllowed(userId: string, ministryId: string) {
    if (!(await this.access.canUseMinistry(userId, ministryId))) {
      throw new ForbiddenException(
        'You can only manage projects for your own ministry',
      );
    }
  }

  private async ensureActiveMinistry(id: string) {
    const ministry = await this.prisma.ministries.findUnique({
      where: { id },
    });

    if (!ministry) {
      throw new NotFoundException('Ministry not found');
    }

    if (!ministry.is_active) {
      throw new ConflictException('Ministry is inactive');
    }
  }

  private async ensureAgency(
    id: string,
    ministryId: string,
    mustBeActive: boolean,
  ) {
    const agency = await this.prisma.agencies.findUnique({ where: { id } });

    if (!agency) {
      throw new NotFoundException('Agency not found');
    }

    if (agency.ministry_id !== ministryId) {
      throw new BadRequestException('Agency does not belong to the ministry');
    }

    if (mustBeActive && !agency.is_active) {
      throw new ConflictException('Agency is inactive');
    }
  }

  private async ensureLocation(location: Location) {
    const region = await this.prisma.regions.findUnique({
      where: { id: location.region_id },
    });

    if (!region) {
      throw new NotFoundException('Region not found');
    }

    if (!location.district_id) {
      return;
    }

    const district = await this.prisma.districts.findUnique({
      where: { id: location.district_id },
    });

    if (!district) {
      throw new NotFoundException('District not found');
    }

    if (district.region_id !== location.region_id) {
      throw new BadRequestException('District does not belong to the region');
    }
  }

  private ensureDates(dates: {
    start_date?: Date | null;
    expected_end_date?: Date | null;
    actual_end_date?: Date | null;
  }) {
    ensureDateOrder(
      dates.start_date,
      dates.expected_end_date,
      'expected_end_date cannot be before start_date',
    );
    ensureDateOrder(
      dates.start_date,
      dates.actual_end_date,
      'actual_end_date cannot be before start_date',
    );
  }

  private async ensureUniqueCode(code: string) {
    const existing = await this.prisma.projects.findUnique({
      where: { project_code: code },
    });

    if (existing) {
      throw new ConflictException('Project code already exists');
    }
  }
}
