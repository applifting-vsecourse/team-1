import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { forecastChange, plannedAmount } from "@/modules/economics/domain/cost-item"
import { checkExpense, ExpenseInput, matchesDraft } from "@/modules/economics/domain/expense"
import {
  expenseDraftId,
  ExpenseReceipt,
  identifyUploads,
  pendingReceiptChanges,
  receiptChanges,
  ReceiptUploads,
} from "@/modules/economics/domain/expense-receipt"
import { ExpensesRepository } from "@/modules/economics/repositories/expenses.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

type Input = Parameters<typeof checkExpense>[0] & {
  draftKey?: string
  receiptKeys?: string[]
  removeReceiptKeys?: string[]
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
    const changes = receiptChanges(files, input.removeReceiptIds, input.removeReceipt)
    if (!input.draftKey && input.receiptKeys?.length)
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    if (input.draftKey && (changes.legacy || (changes.additions.length && !input.receiptKeys)))
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const draftId = input.draftKey
      ? expenseDraftId(organizationId, eventId, input.draftKey)
      : undefined
    const receipts = draftId
      ? identifyUploads({ ...changes, draftId }, input.receiptKeys, draftId)
      : changes
    if (receipts.removeIds.length)
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const existing = draftId
        ? await this.expenses.findDraft(organizationId, eventId, draftId, tx)
        : null
      if (existing && !matchesDraft(existing, itemId, expense, receipts)) throw this.changed()
      const scope = { eventId, organizationId, costItemId: itemId }
      let forecast = expense.amount
      if (itemId !== null) {
        const plan = await this.expenses.loadItem({ ...scope, costItemId: itemId }, tx)
        if (!plan) throw this.forbidden()
        if (plan.item.closedAt && !existing) throw this.closed()
        forecast = forecastChange(
          plannedAmount(plan.item, plan.participantCount),
          plan.paidBefore - (existing?.amount ?? 0),
          expense.amount,
        )
      }
      const { id } = existing ?? (await this.expenses.insert(scope, expense, receipts, tx))
      return { id, forecastChange: forecast }
    })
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
    const changes = receiptChanges(files, input.removeReceiptIds, input.removeReceipt)
    const receipts = identifyUploads(changes, input.receiptKeys, id)
    const expense = this.checked(input)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const pending =
        receipts.removeIds.length || input.receiptKeys?.length || input.removeReceiptKeys?.length
          ? pendingReceiptChanges(
              receipts,
              await this.expenses.findReceiptIds(key, tx),
              input.removeReceiptKeys,
            )
          : receipts
      if (!pending) throw this.forbidden()
      const result = await this.expenses.update(key, expense, pending, tx)
      if (result === "MISSING") throw this.forbidden()
      if (result === "CLOSED") throw this.closed()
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
  }

  /** The rules a new and a changed expense share. */
  private checked(input: Input, defaultDate?: Date): ExpenseInput {
    const checked = checkExpense(input, defaultDate)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return checked.expense
  }

  private changed(): AppException {
    return new AppException(HttpStatus.CONFLICT, "COST_EXPENSE_ALREADY_RECORDED")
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
