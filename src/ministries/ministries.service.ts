import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMinistryDto } from './dto/create-ministry.dto.js';
import { UpdateMinistryDto } from './dto/update-ministry.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class MinistriesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL MINISTRIES
  async findAll() {
    return this.prisma.ministries.findMany({
      orderBy: { created_at: 'desc' },
    });
  }

  // GET ONE MINISTRY
  async findOne(id: string) {
    const ministry = await this.prisma.ministries.findUnique({
      where: { id },
    });

    if (!ministry) {
      throw new NotFoundException('Ministry not found');
    }

    return ministry;
  }

  // GET MINISTRY WITH ITS AGENCIES
  async findMinistryWithAgencies(id: string) {
    const ministry = await this.prisma.ministries.findUnique({
      where: { id },
      include: { agencies: { orderBy: { name: 'asc' } } },
    });

    if (!ministry) {
      throw new NotFoundException('Ministry not found');
    }

    return ministry;
  }

  // CREATE MINISTRY
  async create(dto: CreateMinistryDto) {
    await this.ensureUnique(dto.name, dto.code);

    return this.audit.track({ action: 'CREATE', entity: 'ministries' }, (tx) =>
      tx.ministries.create({
        data: {
          name: dto.name,
          code: dto.code,
          description: dto.description,
        },
      }),
    );
  }

  // UPDATE MINISTRY
  async update(id: string, dto: UpdateMinistryDto) {
    const ministry = await this.findOne(id);

    await this.ensureUnique(
      dto.name !== ministry.name ? dto.name : undefined,
      dto.code !== ministry.code ? dto.code : undefined,
    );

    if (dto.is_active === false && ministry.is_active) {
      await this.ensureNoActiveAgencies(id);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'ministries', before: ministry },
      (tx) =>
        tx.ministries.update({
          where: { id },
          data: {
            name: dto.name,
            code: dto.code,
            description: dto.description,
            is_active: dto.is_active,
            updated_at: new Date(),
          },
        }),
    );
  }

  // DEACTIVATE MINISTRY (the record is kept to preserve history)
  async remove(id: string) {
    const ministry = await this.findOne(id);
    await this.ensureNoActiveAgencies(id);

    return this.audit.track(
      { action: 'DEACTIVATE', entity: 'ministries', before: ministry },
      (tx) =>
        tx.ministries.update({
          where: { id },
          data: { is_active: false, updated_at: new Date() },
        }),
    );
  }

  private async ensureUnique(name?: string, code?: string) {
    if (name) {
      const existing = await this.prisma.ministries.findUnique({
        where: { name },
      });

      if (existing) {
        throw new ConflictException('Ministry name already exists');
      }
    }

    if (code) {
      const existing = await this.prisma.ministries.findUnique({
        where: { code },
      });

      if (existing) {
        throw new ConflictException('Ministry code already exists');
      }
    }
  }

  private async ensureNoActiveAgencies(id: string) {
    const activeAgencies = await this.prisma.agencies.count({
      where: { ministry_id: id, is_active: true },
    });

    if (activeAgencies > 0) {
      throw new ConflictException(
        'Cannot deactivate a ministry that has active agencies',
      );
    }
  }
}
