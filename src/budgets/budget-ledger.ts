import { ConflictException, NotFoundException } from '@nestjs/common';
import { toMoney } from '../common/utils/money.js';
import type { Prisma } from '../generated/prisma/client.js';

// Expenditures that have passed approval, whether or not they are paid yet
export const COMMITTED = ['APPROVED', 'PAID'];

// Every change that touches a budget limit takes this lock first, inside its
// transaction, so concurrent changes are checked one after another
export async function lockBudget(
  tx: Prisma.TransactionClient,
  budgetId: string,
) {
  await tx.$queryRaw`SELECT id FROM project_budgets WHERE id = ${budgetId}::uuid FOR UPDATE`;
}

export async function budgetTotals(
  client: Prisma.TransactionClient,
  budgetId: string,
) {
  const sum = (statuses: string[]) =>
    client.expenditures.aggregate({
      where: { budget_id: budgetId, payment_status: { in: statuses } },
      _sum: { amount: true },
    });

  // Sequential: a transaction runs on a single connection
  const releases = await client.fund_releases.aggregate({
    where: { budget_id: budgetId },
    _sum: { amount: true },
  });
  const pending = await sum(['PENDING_APPROVAL']);
  const committed = await sum(COMMITTED);
  const paid = await sum(['PAID']);

  return {
    released: toMoney(releases._sum.amount),
    pending: toMoney(pending._sum.amount),
    committed: toMoney(committed._sum.amount),
    paid: toMoney(paid._sum.amount),
  };
}

// Called after a write and inside its transaction: throwing undoes the write
export async function ensureWithinLimits(
  tx: Prisma.TransactionClient,
  budgetId: string,
) {
  const budget = await tx.project_budgets.findUnique({
    where: { id: budgetId },
  });

  if (!budget) {
    throw new NotFoundException('Budget not found');
  }

  const { released, committed, paid } = await budgetTotals(tx, budgetId);

  if (released.greaterThan(budget.approved_amount)) {
    throw new ConflictException(
      'Total releases would exceed the approved budget',
    );
  }

  if (committed.greaterThan(budget.approved_amount)) {
    throw new ConflictException(
      'Approved expenditures would exceed the approved budget',
    );
  }

  if (paid.greaterThan(released)) {
    throw new ConflictException(
      'Paid expenditures would exceed the funds released',
    );
  }
}
