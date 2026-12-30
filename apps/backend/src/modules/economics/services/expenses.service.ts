import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { forecastChange, plannedAmount } from "@/modules/economics/domain/cost-item"
import { checkExpense, ExpenseInput } from "@/modules/economics/domain/expense"
import {
  canRemoveReceipts,
  ExpenseReceipt,
  receiptChanges,
  ReceiptUploads,
} from "@/modules/economics/domain/expense-receipt"
import {
  DrawnReserve,
  ExpensesRepository,
} from "@/modules/economics/repositories/expenses.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/** An expense is drawn only from a reserve that exists and is open (D-388, D-212). */
function assertReserve<T>(
  result: T,
): asserts result is Exclude<T, "NO_RESERVE" | "RESERVE_CLOSED"> {
  if (result === "NO_RESERVE")
    throw new AppException(HttpStatus.BAD_REQUEST, "COST_EXPENSE_RESERVE_MISSING")
  if (result === "RESERVE_CLOSED")
    throw new AppException(HttpStatus.CONFLICT, "COST_RESERVE_CLOSED")
}

type Input = Parameters<typeof checkExpense>[0] & {
  removeReceipt?: boolean
  removeReceiptIds?: string[]
}

@Injectable()
export class ExpensesService {
  constructor(
    private readonly expenses: ExpensesRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly access: OrganizationAccessService,
  ) {}

  /** Records an expense; without a date it is today's in Prague. */
  async create(
    user: Identity,
    eventId: string,
    itemId: string | null,
    input: Input,
    files?: ReceiptUploads,
  ): Promise<{ id: string; forecastChange: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expense = this.checked(input, todayInPrague(new Date()))
    const receipts = receiptChanges(files, input.removeReceiptIds, input.removeReceipt)
    if (receipts.removeIds.length)
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    if (itemId === null) {
      const created = await this.expenses.createUnassigned(
        eventId,
        organizationId,
        expense,
        receipts,
      )
      assertReserve(created)
      return {
        id: created.id,
        forecastChange: created.reserve
          ? this.reserveChange(created.reserve, expense.amount)
          : expense.amount,
      }
    }
    const created = await this.expenses.create(itemId, eventId, organizationId, expense, receipts)
    if (!created) throw this.forbidden()
    if (created === "CLOSED") throw this.closed()
    assertReserve(created)
    return {
      id: created.id,
      // A draw is counted in the reserve, so the item's plan has nothing to do with it (D-388).
      forecastChange: created.reserve
        ? this.reserveChange(created.reserve, expense.amount)
        : forecastChange(
            plannedAmount(created.item, created.participantCount),
            created.paidBefore,
            expense.amount,
          ),
    }
  }

  async update(
    user: Identity,
    eventId: string,
    costItemId: string | null,
    id: string,
    input: Input,
    files?: ReceiptUploads,
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    const receipts = receiptChanges(files, input.removeReceiptIds, input.removeReceipt)
    const expense = this.checked(input)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      if (receipts.removeIds.length) {
        const storedIds = await this.expenses.findReceiptIds(key, tx)
        if (!canRemoveReceipts(receipts.removeIds, storedIds)) throw this.forbidden()
      }
      const result = await this.expenses.update(key, expense, receipts, tx)
      if (result === "MISSING") throw this.forbidden()
      if (result === "CLOSED") throw this.closed()
      assertReserve(result)
    })
    return { id }
  }

  async getReceipt(
    user: Identity,
    eventId: string,
    id: string,
    receiptId?: string,
  ): Promise<ExpenseReceipt> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expense = await this.expenses.findReceipt({ id, eventId, organizationId }, receiptId)
    if (!expense) throw this.forbidden()
    const [receipt] = expense.receipts
    // A caller-supplied ID must not reveal whether it belongs to another expense.
    if (!receipt && receiptId !== undefined) throw this.forbidden()
    if (!receipt) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return receipt
  }

  async delete(
    user: Identity,
    eventId: string,
    costItemId: string | null,
    id: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    const result = await this.expenses.delete(key)
    if (result === "MISSING") throw this.forbidden()
    if (result === "CLOSED") throw this.closed()
    assertReserve(result)
  }

  /** How much a new draw adds to the costs of the event: its part over the amount (D-211). */
  private reserveChange(reserve: DrawnReserve, amount: number): number {
    return forecastChange(reserve.amount, reserve.paidBefore, amount)
  }

  /** The rules a new and a changed expense share. */
  private checked(input: Input, defaultDate?: Date): ExpenseInput {
    const checked = checkExpense(input, defaultDate)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return checked.expense
  }

  /** The item has to be reopened before its expenses change (D-212). */
  private closed(): AppException {
    return new AppException(HttpStatus.CONFLICT, "COST_ITEM_CLOSED")
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
