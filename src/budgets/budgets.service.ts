import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { toMoney } from '../common/utils/money.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import {
  budgetTotals,
  ensureWithinLimits,
  lockBudget,
} from './budget-ledger.js';
import { CreateBudgetDto } from './dto/create-budget.dto.js';
import { ReviseBudgetDto } from './dto/revise-budget.dto.js';

type Figure =
  | 'approved_budget'
  | 'released_funds'
  | 'pending_expenditure'
  | 'approved_expenditure'
  | 'paid_expenditure'
  | 'available_funds';

@Injectable()
export class BudgetsService {
  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
    private audit: AuditService,
  ) {}

  // GET PROJECT BUDGETS
  async findAll(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);
    return this.budgetsOf(projectId);
  }

  // GET ONE BUDGET (also confirms that the user can reach it)
  async findOne(userId: string, projectId: string, id: string) {
    await this.access.ensureAccess(userId, projectId);

    const budget = await this.prisma.project_budgets.findFirst({
      where: { id, project_id: projectId },
    });

    if (!budget) {
      throw new NotFoundException('Budget not found for this project');
    }

    return budget;
  }

  // FINANCIAL SUMMARY: each figure is kept separate, and currencies are never
  // added together
  async summary(userId: string, projectId: string) {
    await this.access.ensureAccess(userId, projectId);
    return this.figures(projectId);
  }

  // The calculation alone: callers must already have decided who may see it
  async figures(projectId: string) {
    const totals = new Map<string, Record<Figure, Prisma.Decimal>>();
    const budgets = [];

    for (const budget of await this.budgetsOf(projectId)) {
      const sums = await budgetTotals(this.prisma, budget.id);
      const figures = {
        approved_budget: toMoney(budget.approved_amount),
        released_funds: sums.released,
        pending_expenditure: sums.pending,
        approved_expenditure: sums.committed,
        paid_expenditure: sums.paid,
        available_funds: sums.released.minus(sums.paid),
      };

      const running =
        totals.get(budget.currency) ?? ({} as Record<Figure, Prisma.Decimal>);
      for (const [key, value] of Object.entries(figures) as [
        Figure,
        Prisma.Decimal,
      ][]) {
        running[key] = value.plus(running[key] ?? 0);
      }
      totals.set(budget.currency, running);

      budgets.push({
        budget_id: budget.id,
        fiscal_year: budget.fiscal_year,
        currency: budget.currency,
        ...format(figures),
      });
    }

    return {
      budgets,
      totals: [...totals].map(([currency, figures]) => ({
        currency,
        ...format(figures),
      })),
    };
  }

  // RECORD AN APPROVED BUDGET (the user doing so is recorded as approver)
  async create(userId: string, projectId: string, dto: CreateBudgetDto) {
    await this.access.ensureAccess(userId, projectId);

    const currency = dto.currency ?? 'GHS';
    const existing = await this.prisma.project_budgets.findFirst({
      where: {
        project_id: projectId,
        fiscal_year: dto.fiscal_year,
        currency,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A budget already exists for this fiscal year and currency',
      );
    }

    return this.audit.track(
      { action: 'APPROVE', entity: 'project_budgets' },
      (tx) =>
        tx.project_budgets.create({
          data: {
            project_id: projectId,
            fiscal_year: dto.fiscal_year,
            approved_amount: dto.approved_amount,
            currency,
            approval_date: new Date(dto.approval_date),
            description: dto.description,
            approved_by: userId,
          },
        }),
    );
  }

  // REVISE THE APPROVED AMOUNT (the earlier figure is kept in the audit log)
  async revise(
    userId: string,
    projectId: string,
    id: string,
    dto: ReviseBudgetDto,
  ) {
    const budget = await this.findOne(userId, projectId, id);

    return this.audit.track(
      {
        action: 'REVISE',
        entity: 'project_budgets',
        before: budget,
        note: { reason: dto.reason },
      },
      async (tx) => {
        await lockBudget(tx, id);

        const revised = await tx.project_budgets.update({
          where: { id },
          data: {
            approved_amount: dto.approved_amount,
            approval_date: new Date(dto.approval_date),
            approved_by: userId,
            updated_at: new Date(),
          },
        });

        await ensureWithinLimits(tx, id);
        return revised;
      },
    );
  }

  private budgetsOf(projectId: string) {
    return this.prisma.project_budgets.findMany({
      where: { project_id: projectId },
      orderBy: [{ fiscal_year: 'desc' }, { currency: 'asc' }],
    });
  }
}

function format<K extends string>(figures: Record<K, Prisma.Decimal>) {
  return Object.fromEntries(
    Object.entries<Prisma.Decimal>(figures).map(([key, value]) => [
      key,
      value.toFixed(2),
    ]),
  ) as Record<K, string>;
}
