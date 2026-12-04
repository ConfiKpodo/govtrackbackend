import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateFundingSourceDto } from './dto/create-funding-source.dto.js';
import { UpdateFundingSourceDto } from './dto/update-funding-source.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class FundingSourcesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL FUNDING SOURCES
  async findAll() {
    return this.prisma.funding_sources.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // GET ONE FUNDING SOURCE
  async findOne(id: string) {
    const fundingSource = await this.prisma.funding_sources.findUnique({
      where: { id },
    });

    if (!fundingSource) {
      throw new NotFoundException('Funding source not found');
    }

    return fundingSource;
  }

  // CREATE FUNDING SOURCE
  async create(dto: CreateFundingSourceDto) {
    await this.ensureUniqueName(dto.name);

    return this.audit.track(
      { action: 'CREATE', entity: 'funding_sources' },
      (tx) =>
        tx.funding_sources.create({
          data: {
            name: dto.name,
            description: dto.description,
          },
        }),
    );
  }

  // UPDATE FUNDING SOURCE
  async update(id: string, dto: UpdateFundingSourceDto) {
    const fundingSource = await this.findOne(id);

    if (dto.name && dto.name !== fundingSource.name) {
      await this.ensureUniqueName(dto.name);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'funding_sources', before: fundingSource },
      (tx) =>
        tx.funding_sources.update({
          where: { id },
          data: {
            name: dto.name,
            description: dto.description,
          },
        }),
    );
  }

  // DELETE FUNDING SOURCE
  async remove(id: string) {
    const fundingSource = await this.findOne(id);

    const releases = await this.prisma.fund_releases.count({
      where: { funding_source_id: id },
    });

    if (releases > 0) {
      throw new ConflictException(
        'Cannot delete a funding source that has fund releases',
      );
    }

    return this.audit.track(
      {
        action: 'DELETE',
        entity: 'funding_sources',
        before: fundingSource,
        after: null,
      },
      (tx) =>
        tx.funding_sources.delete({
          where: { id },
        }),
    );
  }

  private async ensureUniqueName(name: string) {
    const existing = await this.prisma.funding_sources.findUnique({
      where: { name },
    });

    if (existing) {
      throw new ConflictException('Funding source already exists');
    }
  }
}
