import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAgencyDto } from './dto/create-agency.dto.js';
import { UpdateAgencyDto } from './dto/update-agency.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class AgenciesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL AGENCIES
  async findAll() {
    return this.prisma.agencies.findMany({
      orderBy: { created_at: 'desc' },
    });
  }

  // GET ONE AGENCY WITH ITS MINISTRY
  async findOne(id: string) {
    const agency = await this.prisma.agencies.findUnique({
      where: { id },
      include: { ministries: true },
    });

    if (!agency) {
      throw new NotFoundException('Agency not found');
    }

    return agency;
  }

  // CREATE AGENCY
  async create(dto: CreateAgencyDto) {
    await this.ensureActiveMinistry(dto.ministry_id);
    await this.ensureUniqueName(dto.ministry_id, dto.name);

    if (dto.code) {
      await this.ensureUniqueCode(dto.code);
    }

    return this.audit.track({ action: 'CREATE', entity: 'agencies' }, (tx) =>
      tx.agencies.create({
        data: {
          ministry_id: dto.ministry_id,
          name: dto.name,
          code: dto.code,
          description: dto.description,
        },
      }),
    );
  }

  // UPDATE AGENCY
  async update(id: string, dto: UpdateAgencyDto) {
    const agency = await this.findOne(id);

    const ministryId = dto.ministry_id ?? agency.ministry_id;
    const name = dto.name ?? agency.name;
    const isMoving = ministryId !== agency.ministry_id;
    const isReactivating = dto.is_active === true && !agency.is_active;

    if (isMoving) {
      await this.ensureNothingLinked(id);
    }

    if (isMoving || isReactivating) {
      await this.ensureActiveMinistry(ministryId);
    }

    if (isMoving || name !== agency.name) {
      await this.ensureUniqueName(ministryId, name);
    }

    if (dto.code && dto.code !== agency.code) {
      await this.ensureUniqueCode(dto.code);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'agencies', before: agency },
      (tx) =>
        tx.agencies.update({
          where: { id },
          data: {
            ministry_id: dto.ministry_id,
            name: dto.name,
            code: dto.code,
            description: dto.description,
            is_active: dto.is_active,
          },
        }),
    );
  }

  // DEACTIVATE AGENCY (the record is kept to preserve history)
  async remove(id: string) {
    const agency = await this.findOne(id);

    return this.audit.track(
      { action: 'DEACTIVATE', entity: 'agencies', before: agency },
      (tx) =>
        tx.agencies.update({
          where: { id },
          data: { is_active: false },
        }),
    );
  }

  private async ensureActiveMinistry(ministryId: string) {
    const ministry = await this.prisma.ministries.findUnique({
      where: { id: ministryId },
    });

    if (!ministry) {
      throw new NotFoundException('Ministry not found');
    }

    if (!ministry.is_active) {
      throw new ConflictException('Ministry is inactive');
    }
  }

  private async ensureUniqueName(ministryId: string, name: string) {
    const existing = await this.prisma.agencies.findUnique({
      where: { ministry_id_name: { ministry_id: ministryId, name } },
    });

    if (existing) {
      throw new ConflictException(
        'Agency name already exists in this ministry',
      );
    }
  }

  private async ensureUniqueCode(code: string) {
    const existing = await this.prisma.agencies.findUnique({
      where: { code },
    });

    if (existing) {
      throw new ConflictException('Agency code already exists');
    }
  }

  // Projects and users store both ministry and agency, so moving a linked
  // agency would leave those records pointing at mismatched organisations
  private async ensureNothingLinked(id: string) {
    const [projects, users] = await Promise.all([
      this.prisma.projects.count({ where: { agency_id: id } }),
      this.prisma.users.count({ where: { agency_id: id } }),
    ]);

    if (projects > 0 || users > 0) {
      throw new ConflictException(
        'Cannot move an agency that has linked projects or users',
      );
    }
  }
}
