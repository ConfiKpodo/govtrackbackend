import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateContractorDto } from './dto/create-contractor.dto.js';
import { UpdateContractorDto } from './dto/update-contractor.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class ContractorsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // GET ALL CONTRACTORS
  async findAll() {
    return this.prisma.contractors.findMany({
      orderBy: { company_name: 'asc' },
    });
  }

  // GET ONE CONTRACTOR
  async findOne(id: string) {
    const contractor = await this.prisma.contractors.findUnique({
      where: { id },
    });

    if (!contractor) {
      throw new NotFoundException('Contractor not found');
    }

    return contractor;
  }

  // CREATE CONTRACTOR
  async create(dto: CreateContractorDto) {
    if (dto.registration_number) {
      await this.ensureUniqueRegistration(dto.registration_number);
    }

    return this.audit.track({ action: 'CREATE', entity: 'contractors' }, (tx) =>
      tx.contractors.create({
        data: {
          company_name: dto.company_name,
          registration_number: dto.registration_number,
          contact_email: dto.contact_email,
          contact_phone: dto.contact_phone,
          address: dto.address,
        },
      }),
    );
  }

  // UPDATE CONTRACTOR
  async update(id: string, dto: UpdateContractorDto) {
    const contractor = await this.findOne(id);

    if (
      dto.registration_number &&
      dto.registration_number !== contractor.registration_number
    ) {
      await this.ensureUniqueRegistration(dto.registration_number);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'contractors', before: contractor },
      (tx) =>
        tx.contractors.update({
          where: { id },
          data: {
            company_name: dto.company_name,
            registration_number: dto.registration_number,
            contact_email: dto.contact_email,
            contact_phone: dto.contact_phone,
            address: dto.address,
            updated_at: new Date(),
          },
        }),
    );
  }

  // DELETE CONTRACTOR
  async remove(id: string) {
    const contractor = await this.findOne(id);

    const contracts = await this.prisma.contracts.count({
      where: { contractor_id: id },
    });

    if (contracts > 0) {
      throw new ConflictException(
        'Cannot delete a contractor that has contracts',
      );
    }

    return this.audit.track(
      {
        action: 'DELETE',
        entity: 'contractors',
        before: contractor,
        after: null,
      },
      (tx) =>
        tx.contractors.delete({
          where: { id },
        }),
    );
  }

  private async ensureUniqueRegistration(registrationNumber: string) {
    const existing = await this.prisma.contractors.findUnique({
      where: { registration_number: registrationNumber },
    });

    if (existing) {
      throw new ConflictException('Registration number already exists');
    }
  }
}
