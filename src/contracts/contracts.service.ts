import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ensureDateOrder, toDate } from '../common/utils/date.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { CreateContractDto } from './dto/create-contract.dto.js';
import { UpdateContractDto } from './dto/update-contract.dto.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class ContractsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT CONTRACTS
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);

    return this.prisma.contracts.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: 'desc' },
      include: { contractors: true },
    });
  }

  // GET ONE CONTRACT
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const contract = await this.prisma.contracts.findFirst({
      where: { id, project_id: projectId },
      include: { contractors: true },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found for this project');
    }

    return contract;
  }

  // CREATE CONTRACT
  async create(userId: string, projectId: string, dto: CreateContractDto) {
    await this.access.ensureAccess(userId, projectId);
    await this.ensureContractorExists(dto.contractor_id);

    const startDate = toDate(dto.start_date);
    const endDate = toDate(dto.end_date);
    ensureDateOrder(startDate, endDate, 'end_date cannot be before start_date');

    await this.ensureUniqueNumber(dto.contract_number);

    return this.audit.track({ action: 'CREATE', entity: 'contracts' }, (tx) =>
      tx.contracts.create({
        data: {
          project_id: projectId,
          contractor_id: dto.contractor_id,
          contract_number: dto.contract_number,
          contract_title: dto.contract_title,
          description: dto.description,
          contract_amount: dto.contract_amount,
          currency: dto.currency,
          award_date: toDate(dto.award_date),
          start_date: startDate,
          end_date: endDate,
          status: dto.status,
        },
      }),
    );
  }

  // UPDATE CONTRACT
  async update(
    userId: string,
    projectId: string,
    id: string,
    dto: UpdateContractDto,
  ) {
    const contract = await this.findOne(userId, projectId, id);

    if (contract.status !== 'DRAFT') {
      this.ensureTermsUnchanged(contract, dto);
    }

    if (dto.contractor_id && dto.contractor_id !== contract.contractor_id) {
      await this.ensureContractorExists(dto.contractor_id);
    }

    const startDate = toDate(dto.start_date);
    const endDate = toDate(dto.end_date);
    ensureDateOrder(
      startDate === undefined ? contract.start_date : startDate,
      endDate === undefined ? contract.end_date : endDate,
      'end_date cannot be before start_date',
    );

    if (
      dto.contract_number &&
      dto.contract_number !== contract.contract_number
    ) {
      await this.ensureUniqueNumber(dto.contract_number);
    }

    return this.audit.track(
      { action: 'UPDATE', entity: 'contracts', before: contract },
      (tx) =>
        tx.contracts.update({
          where: { id },
          data: {
            contractor_id: dto.contractor_id,
            contract_number: dto.contract_number,
            contract_title: dto.contract_title,
            description: dto.description,
            contract_amount: dto.contract_amount,
            currency: dto.currency,
            award_date: toDate(dto.award_date),
            start_date: startDate,
            end_date: endDate,
            status: dto.status,
            updated_at: new Date(),
          },
        }),
    );
  }

  // Financial history must not be overwritten once a contract leaves DRAFT.
  // Returning to DRAFT is blocked so this cannot be bypassed.
  private ensureTermsUnchanged(
    contract: {
      contractor_id: string;
      contract_amount: Prisma.Decimal;
      currency: string;
    },
    dto: UpdateContractDto,
  ) {
    if (dto.status === 'DRAFT') {
      throw new ConflictException('A contract cannot return to DRAFT');
    }

    const changed =
      (dto.contractor_id !== undefined &&
        dto.contractor_id !== contract.contractor_id) ||
      (dto.currency !== undefined && dto.currency !== contract.currency) ||
      (dto.contract_amount !== undefined &&
        !new Prisma.Decimal(dto.contract_amount).equals(
          contract.contract_amount,
        ));

    if (changed) {
      throw new ConflictException(
        'Contractor, amount and currency can only be changed while the contract is in DRAFT',
      );
    }
  }

  private async ensureContractorExists(id: string) {
    const contractor = await this.prisma.contractors.findUnique({
      where: { id },
    });

    if (!contractor) {
      throw new NotFoundException('Contractor not found');
    }
  }

  private async ensureUniqueNumber(contractNumber: string) {
    const existing = await this.prisma.contracts.findUnique({
      where: { contract_number: contractNumber },
    });

    if (existing) {
      throw new ConflictException('Contract number already exists');
    }
  }
}
