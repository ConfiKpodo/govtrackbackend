import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditEntry, AuditService } from '../audit/audit.service.js';
import { ensureWithinLimits, lockBudget } from '../budgets/budget-ledger.js';
import { BudgetsService } from '../budgets/budgets.service.js';
import { toDate } from '../common/utils/date.js';
import { isRecordNotFound } from '../common/utils/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateExpenditureDto } from './dto/create-expenditure.dto.js';
import { DecideExpenditureDto } from './dto/decide-expenditure.dto.js';
import { PayExpenditureDto } from './dto/pay-expenditure.dto.js';
import { UpdateExpenditureDto } from './dto/update-expenditure.dto.js';

// DRAFT -> PENDING_APPROVAL -> APPROVED -> PAID, or REJECTED while pending
@Injectable()
export class ExpendituresService {
  constructor(
    private prisma: PrismaService,
    private budgets: BudgetsService,
    private audit: AuditService,
  ) {}

  // GET BUDGET EXPENDITURES
  async findAll(userId: string, projectId: string, budgetId: string) {
    await this.budgets.findOne(userId, projectId, budgetId);

    return this.prisma.expenditures.findMany({
      where: { budget_id: budgetId },
      orderBy: [{ expenditure_date: 'desc' }, { created_at: 'desc' }],
    });
  }

  // GET ONE EXPENDITURE
  async findOne(
    userId: string,
    projectId: string,
    budgetId: string,
    id: string,
  ) {
    await this.budgets.findOne(userId, projectId, budgetId);

    const expenditure = await this.prisma.expenditures.findFirst({
      where: { id, budget_id: budgetId },
    });

    if (!expenditure) {
      throw new NotFoundException('Expenditure not found for this budget');
    }

    return expenditure;
  }

  // RECORD EXPENDITURE
  async create(
    userId: string,
    projectId: string,
    budgetId: string,
    dto: CreateExpenditureDto,
  ) {
    const budget = await this.budgets.findOne(userId, projectId, budgetId);

    return this.audit.track(
      { action: 'RECORD', entity: 'expenditures' },
      (tx) =>
        tx.expenditures.create({
          data: {
            project_id: projectId,
            budget_id: budgetId,
            currency: budget.currency,
            amount: dto.amount,
            expenditure_date: new Date(dto.expenditure_date),
            description: dto.description,
            payment_status: dto.save_as_draft ? 'DRAFT' : 'PENDING_APPROVAL',
            recorded_by: userId,
          },
        }),
    );
  }

  // EDIT A DRAFT
  async update(
    userId: string,
    projectId: string,
    budgetId: string,
    id: string,
    dto: UpdateExpenditureDto,
  ) {
    const current = await this.findOne(userId, projectId, budgetId, id);
    this.ensureRecorder(current, userId);
    this.ensureStatus(current, 'DRAFT');

    return this.transition(
      { action: 'UPDATE', entity: 'expenditures', before: current },
      id,
      'DRAFT',
      {
        amount: dto.amount,
        expenditure_date: toDate(dto.expenditure_date) ?? undefined,
        description: dto.description,
      },
    );
  }

  // SEND A DRAFT FOR APPROVAL
  async submit(
    userId: string,
    projectId: string,
    budgetId: string,
    id: string,
  ) {
    const current = await this.findOne(userId, projectId, budgetId, id);
    this.ensureRecorder(current, userId);
    this.ensureStatus(current, 'DRAFT');

    return this.transition(
      { action: 'SUBMIT', entity: 'expenditures', before: current },
      id,
      'DRAFT',
      { payment_status: 'PENDING_APPROVAL' },
    );
  }

  // APPROVE OR REJECT
  async decide(
    userId: string,
    projectId: string,
    budgetId: string,
    id: string,
    dto: DecideExpenditureDto,
  ) {
    const current = await this.findOne(userId, projectId, budgetId, id);

    if (current.recorded_by === userId) {
      throw new ForbiddenException(
        'You cannot approve or reject an expenditure you recorded',
      );
    }

    this.ensureStatus(current, 'PENDING_APPROVAL');
    const approved = dto.decision === 'APPROVED';

    return this.transition(
      {
        action: approved ? 'APPROVE' : 'REJECT',
        entity: 'expenditures',
        before: current,
        note: dto.remarks ? { remarks: dto.remarks } : undefined,
      },
      id,
      'PENDING_APPROVAL',
      // The database does not allow an approver on rejected rows: the audit
      // log records who rejected it
      approved
        ? {
            payment_status: 'APPROVED',
            approved_by: userId,
            approved_at: new Date(),
          }
        : { payment_status: 'REJECTED' },
      approved ? budgetId : undefined,
    );
  }

  // MARK AS PAID
  async pay(
    userId: string,
    projectId: string,
    budgetId: string,
    id: string,
    dto: PayExpenditureDto,
  ) {
    const current = await this.findOne(userId, projectId, budgetId, id);
    this.ensureStatus(current, 'APPROVED');

    const duplicate = await this.prisma.expenditures.findUnique({
      where: { payment_reference: dto.payment_reference },
    });

    if (duplicate) {
      throw new ConflictException('Payment reference already exists');
    }

    return this.transition(
      { action: 'PAY', entity: 'expenditures', before: current },
      id,
      'APPROVED',
      { payment_status: 'PAID', payment_reference: dto.payment_reference },
      budgetId,
    );
  }

  // Applies a change only if the status has not moved in the meantime. With
  // limitedBy, the change is also undone if it breaks that budget's limits.
  private async transition(
    entry: AuditEntry,
    id: string,
    from: string,
    data: Prisma.expendituresUncheckedUpdateInput,
    limitedBy?: string,
  ) {
    try {
      return await this.audit.track(entry, async (tx) => {
        if (limitedBy) {
          await lockBudget(tx, limitedBy);
        }

        const result = await tx.expenditures.update({
          where: { id, payment_status: from },
          data: { ...data, updated_at: new Date() },
        });

        if (limitedBy) {
          await ensureWithinLimits(tx, limitedBy);
        }

        return result;
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw new ConflictException(`Expenditure is no longer ${from}`);
      }

      throw error;
    }
  }

  private ensureStatus(current: { payment_status: string }, expected: string) {
    if (current.payment_status !== expected) {
      throw new ConflictException(
        `Expenditure is ${current.payment_status}, not ${expected}`,
      );
    }
  }

  private ensureRecorder(current: { recorded_by: string }, userId: string) {
    // Otherwise someone could change an amount and then approve it themselves
    if (current.recorded_by !== userId) {
      throw new ForbiddenException('Only the recorder can change this draft');
    }
  }
}
