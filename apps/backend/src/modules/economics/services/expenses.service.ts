import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { forecastChange, plannedAmount } from "@/modules/economics/domain/cost-item"
import {
  checkExpense,
  DrawPreview,
  drawPreviewError,
  expenseDraftReplayError,
  expenseEditError,
  ExpenseInput,
  expenseUpdate,
  expenseVersionError,
  OriginalExpense,
  StoredExpense,
} from "@/modules/economics/domain/expense"
import {
  expenseDraftId,
  ExpenseReceipt,
  identifyUploads,
  pendingReceiptChanges,
  receiptChanges,
  ReceiptUploads,
} from "@/modules/economics/domain/expense-receipt"
import { checkDraw, Reserve } from "@/modules/economics/domain/reserve"
import {
  ExpenseKey,
  ExpensesRepository,
} from "@/modules/economics/repositories/expenses.repository"
import { ReserveRepository } from "@/modules/economics/repositories/reserve.repository"
import { CostTotalsService } from "@/modules/economics/services/cost-totals.service"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { ErrorCode } from "@/shared/errors/error-code"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

type Input = Parameters<typeof checkExpense>[0] &
  OriginalExpense &
  DrawPreview & {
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
    private readonly reserves: ReserveRepository,
    private readonly totals: CostTotalsService,
    private readonly unitOfWork: UnitOfWork,
    private readonly access: OrganizationAccessService,
  ) {}

  async findDraft(
    user: Identity,
    eventId: string,
    draftKey: string,
  ): Promise<{ expectedId: string; id: string | null }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expectedId = expenseDraftId(organizationId, eventId, draftKey)
    const saved = await this.expenses.findDraft(organizationId, eventId, expectedId)
    return { expectedId, id: saved?.id ?? null }
  }

  /** Records an expense; without a date it is today's in Prague. */
  async create(
    user: Identity,
    eventId: string,
    itemId: string | null,
    input: Input,
    files?: ReceiptUploads,
  ): Promise<{ id: string; forecastChange: number; replayed?: boolean }> {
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
      // The event may have disappeared while the draft was waiting for its lock.
      if (!(await this.reserves.eventExists(tx, eventId, organizationId))) throw this.forbidden()
      if (draftId && !(await this.expenses.claimDraft(tx, organizationId, eventId, draftId))) {
        const existing = await this.expenses.findDraft(organizationId, eventId, draftId, tx)
        this.assertCurrent(expenseDraftReplayError(existing, itemId, expense, receipts))
        // Other expenses may have changed the forecast since the original write.
        return { id: draftId, replayed: true, forecastChange: 0 }
      }
      const scope = { eventId, organizationId, costItemId: itemId }
      let forecast = expense.amount
      if (itemId !== null) {
        const plan = await this.expenses.loadItem({ ...scope, costItemId: itemId }, tx)
        if (!plan) throw this.forbidden()
        if (plan.item.closedAt) throw this.closed()
        if (!expense.fromReserve)
          forecast = forecastChange(
            plannedAmount(plan.item, plan.participantCount),
            plan.paidBefore,
            expense.amount,
          )
      }
      if (expense.fromReserve) {
        const reserve = await this.reserveForDraw(tx, eventId, organizationId)
        const drawn = await this.verifyDraw(tx, eventId, organizationId, reserve, input)
        forecast = forecastChange(reserve.amount, drawn, expense.amount)
      }
      await this.totals.assertExact(tx, eventId, organizationId, {
        expense: { ...expense, costItemId: itemId },
      })
      const { id } = await this.expenses.insert(scope, expense, receipts, tx)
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
      const { current, reserve } = await this.loadEditable(tx, key, expense.fromReserve)
      const pending =
        receipts.removeIds.length || input.receiptKeys?.length || input.removeReceiptKeys?.length
          ? pendingReceiptChanges(
              receipts,
              await this.expenses.findReceiptIds(key, tx),
              input.removeReceiptKeys,
            )
          : receipts
      if (!pending) throw this.forbidden()
      this.assertCurrent(expenseEditError(current, { ...input, ...expense }, reserve?.id, pending))
      if (expense.fromReserve && reserve)
        await this.verifyDraw(tx, eventId, organizationId, reserve, input, current)
      const update = expenseUpdate(current, expense, pending, new Date())
      if (!update) return
      await this.totals.assertExact(tx, eventId, organizationId, {
        expense: { ...expense, costItemId, id },
      })
      await this.expenses.update(key, update, pending, tx)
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
    version: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const { current } = await this.loadEditable(tx, key, false)
      this.assertCurrent(expenseVersionError(current, version))
      await this.expenses.delete(tx, key)
    })
  }

  private async loadEditable(
    tx: Transaction,
    key: ExpenseKey,
    fromReserve: boolean,
  ): Promise<{ current: StoredExpense; reserve: Reserve | null }> {
    const current = await this.expenses.findForChange(tx, key)
    if (!current) throw this.forbidden()
    if (current.costItem?.closedAt) throw this.closed()
    const reserve =
      current.fromReserve || fromReserve
        ? await this.reserveForDraw(tx, key.eventId, key.organizationId)
        : null
    return { current, reserve }
  }

  private assertCurrent(error: ErrorCode | null): void {
    if (error)
      throw new AppException(
        error === "VALIDATION_FAILED" ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT,
        error,
      )
  }

  private async verifyDraw(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    reserve: Reserve,
    preview: DrawPreview,
    current?: Pick<ExpenseInput, "fromReserve" | "amount">,
  ): Promise<number> {
    const drawn = await this.reserves.drawn(tx, eventId, organizationId)
    this.assertCurrent(drawPreviewError(preview, reserve, drawn, current))
    return drawn
  }

  private async reserveForDraw(
    tx: Transaction,
    eventId: string,
    organizationId: string,
  ): Promise<Reserve> {
    const checked = checkDraw(await this.reserves.findByEvent(eventId, organizationId, tx))
    if ("error" in checked) {
      const status =
        checked.error === "COST_RESERVE_CLOSED" ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST
      throw new AppException(status, checked.error)
    }
    return checked.reserve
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
