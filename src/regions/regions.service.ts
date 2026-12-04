import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateRegionDto } from './dto/create-region.dto.js';
import { UpdateRegionDto } from './dto/update-region.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class RegionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL REGIONS
  async findAll() {
    return this.prisma.regions.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // GET ONE REGION
  async findOne(id: string) {
    const region = await this.prisma.regions.findUnique({
      where: { id },
    });

    if (!region) {
      throw new NotFoundException('Region not found');
    }

    return region;
  }

  // GET REGION WITH ITS DISTRICTS
  async findRegionWithDistricts(id: string) {
    const region = await this.prisma.regions.findUnique({
      where: { id },
      include: { districts: { orderBy: { name: 'asc' } } },
    });

    if (!region) {
      throw new NotFoundException('Region not found');
    }

    return region;
  }

  // CREATE REGION
  async create(dto: CreateRegionDto) {
    await this.ensureUnique(dto.name, dto.code);

    return this.audit.track({ action: 'CREATE', entity: 'regions' }, (tx) =>
      tx.regions.create({
        data: {
          name: dto.name,
          code: dto.code,
        },
      }),
    );
  }

  // UPDATE REGION
  async update(id: string, dto: UpdateRegionDto) {
    const region = await this.findOne(id);

    await this.ensureUnique(
      dto.name !== region.name ? dto.name : undefined,
      dto.code !== region.code ? dto.code : undefined,
    );

    return this.audit.track(
      { action: 'UPDATE', entity: 'regions', before: region },
      (tx) =>
        tx.regions.update({
          where: { id },
          data: {
            name: dto.name,
            code: dto.code,
          },
        }),
    );
  }

  // DELETE REGION
  async remove(id: string) {
    const region = await this.findOne(id);

    const [districts, projects] = await Promise.all([
      this.prisma.districts.count({ where: { region_id: id } }),
      this.prisma.projects.count({ where: { region_id: id } }),
    ]);

    if (districts > 0 || projects > 0) {
      throw new ConflictException(
        'Cannot delete a region that has districts or projects',
      );
    }

    return this.audit.track(
      { action: 'DELETE', entity: 'regions', before: region, after: null },
      (tx) =>
        tx.regions.delete({
          where: { id },
        }),
    );
  }

  private async ensureUnique(name?: string, code?: string) {
    if (name) {
      const existing = await this.prisma.regions.findUnique({
        where: { name },
      });

      if (existing) {
        throw new ConflictException('Region name already exists');
      }
    }

    if (code) {
      const existing = await this.prisma.regions.findUnique({
        where: { code },
      });

      if (existing) {
        throw new ConflictException('Region code already exists');
      }
    }
  }
}
