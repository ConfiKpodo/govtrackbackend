import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateDistrictDto } from './dto/create-district.dto.js';
import { UpdateDistrictDto } from './dto/update-district.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class DistrictsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL DISTRICTS
  async findAll() {
    return this.prisma.districts.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // GET ONE DISTRICT WITH ITS REGION
  async findOne(id: string) {
    const district = await this.prisma.districts.findUnique({
      where: { id },
      include: { regions: true },
    });

    if (!district) {
      throw new NotFoundException('District not found');
    }

    return district;
  }

  // CREATE DISTRICT
  async create(dto: CreateDistrictDto) {
    await this.ensureRegionExists(dto.region_id);
    await this.ensureUniqueName(dto.region_id, dto.name);

    if (dto.code) {
      await this.ensureUniqueCode(dto.code);
    }

    return this.audit.track({ action: 'CREATE', entity: 'districts' }, (tx) =>
      tx.districts.create({
        data: {
          region_id: dto.region_id,
          name: dto.name,
          code: dto.code,
        },
      }),
    );
  }

  // UPDATE DISTRICT
  async update(id: string, dto: UpdateDistrictDto) {
    const district = await this.findOne(id);

    const regionId = dto.region_id ?? district.region_id;
    const name = dto.name ?? district.name;
    const isMoving = regionId !== district.region_id;

    if (isMoving) {
      // Projects store both region and district, so they must stay consistent
      await this.ensureNoProjects(
        id,
        'Cannot move a district that has linked projects',
      );
      await this.ensureRegionExists(regionId);
    }

    if (isMoving || name !== district.name) {
      await this.ensureUniqueName(regionId, name);
    }

    if (dto.code && dto.code !== district.code) {
      await this.ensureUniqueCode(dto.code);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'districts', before: district },
      (tx) =>
        tx.districts.update({
          where: { id },
          data: {
            region_id: dto.region_id,
            name: dto.name,
            code: dto.code,
          },
        }),
    );
  }

  // DELETE DISTRICT
  async remove(id: string) {
    const district = await this.findOne(id);
    await this.ensureNoProjects(
      id,
      'Cannot delete a district that has linked projects',
    );

    return this.audit.track(
      { action: 'DELETE', entity: 'districts', before: district, after: null },
      (tx) =>
        tx.districts.delete({
          where: { id },
        }),
    );
  }

  private async ensureRegionExists(regionId: string) {
    const region = await this.prisma.regions.findUnique({
      where: { id: regionId },
    });

    if (!region) {
      throw new NotFoundException('Region not found');
    }
  }

  private async ensureUniqueName(regionId: string, name: string) {
    const existing = await this.prisma.districts.findUnique({
      where: { region_id_name: { region_id: regionId, name } },
    });

    if (existing) {
      throw new ConflictException(
        'District name already exists in this region',
      );
    }
  }

  private async ensureUniqueCode(code: string) {
    const existing = await this.prisma.districts.findUnique({
      where: { code },
    });

    if (existing) {
      throw new ConflictException('District code already exists');
    }
  }

  private async ensureNoProjects(id: string, message: string) {
    const projects = await this.prisma.projects.count({
      where: { district_id: id },
    });

    if (projects > 0) {
      throw new ConflictException(message);
    }
  }
}
