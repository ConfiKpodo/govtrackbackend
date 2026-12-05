import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { ensureWithinLimits, lockBudget } from '../budgets/budget-ledger.js';
import { BudgetsService } from '../budgets/budgets.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateFundReleaseDto } from './dto/create-fund-release.dto.js';

@Injectable()
export class FundReleasesService {
  constructor(
    private prisma: PrismaService,
    private budgets: BudgetsService,
    private audit: AuditService,
  ) {}

  // GET BUDGET RELEASES
  async findAll(userId: string, projectId: string, budgetId: string) {
    await this.budgets.findOne(userId, projectId, budgetId);

    return this.prisma.fund_releases.findMany({
      where: { budget_id: budgetId },
      orderBy: [{ release_date: 'desc' }, { created_at: 'desc' }],
      include: { funding_sources: true },
    });
  }

  // RECORD RELEASE
  async create(
    userId: string,
    projectId: string,
    budgetId: string,
    dto: CreateFundReleaseDto,
  ) {
    const budget = await this.budgets.findOne(userId, projectId, budgetId);

    if (dto.funding_source_id) {
      const source = await this.prisma.funding_sources.findUnique({
        where: { id: dto.funding_source_id },
      });

      if (!source) {
        throw new NotFoundException('Funding source not found');
      }
    }

    if (dto.reference_number) {
      const existing = await this.prisma.fund_releases.findUnique({
        where: { reference_number: dto.reference_number },
      });

      if (existing) {
        throw new ConflictException('Reference number already exists');
      }
    }

    return this.audit.track(
      { action: 'RELEASE', entity: 'fund_releases' },
      async (tx) => {
        await lockBudget(tx, budgetId);

        const release = await tx.fund_releases.create({
          data: {
            project_id: projectId,
            budget_id: budgetId,
            currency: budget.currency,
            amount: dto.amount,
            release_date: new Date(dto.release_date),
            funding_source_id: dto.funding_source_id,
            reference_number: dto.reference_number,
            description: dto.description,
            recorded_by: userId,
          },
        });

        await ensureWithinLimits(tx, budgetId);
        return release;
      },
    );
  }
}
