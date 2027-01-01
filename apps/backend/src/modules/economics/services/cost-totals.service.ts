import { Transaction } from "@/core/prisma/unit-of-work"
import {
  ExpenseAmount,
  hasExactTotals,
  PlannedCost,
  PlannedReserve,
} from "@/modules/economics/domain/cost-item"
import { CostItemsRepository } from "@/modules/economics/repositories/cost-items.repository"
import { ExpensesRepository } from "@/modules/economics/repositories/expenses.repository"
import { ReserveRepository } from "@/modules/economics/repositories/reserve.repository"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

type Change =
  | { items: PlannedCost[] }
  | { reserve: PlannedReserve }
  | { expense: ExpenseAmount & { id?: string } }

@Injectable()
export class CostTotalsService {
  constructor(
    private readonly items: CostItemsRepository,
    private readonly reserves: ReserveRepository,
    private readonly expenses: ExpensesRepository,
  ) {}

  async assertExact(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    change: Change,
  ): Promise<void> {
    const items =
      "items" in change ? change.items : await this.items.findByEvent(eventId, organizationId, tx)
    const reserve =
      "reserve" in change
        ? change.reserve
        : await this.reserves.findByEvent(eventId, organizationId, tx)
    // Replace the previous amount even when the edit moves it between funding sources.
    const expense = "expense" in change ? change.expense : undefined
    const paid = await this.expenses.totalsBySource(tx, eventId, organizationId, expense?.id)
    if (expense) paid.push(expense)
    if (!hasExactTotals(items, reserve, paid))
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
  }
}
