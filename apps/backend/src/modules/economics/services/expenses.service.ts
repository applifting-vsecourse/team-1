import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { forecastChange, plannedAmount } from "@/modules/economics/domain/cost-item"
import { checkExpense, ExpenseInput } from "@/modules/economics/domain/expense"
import { receiptChange, UploadedReceipt } from "@/modules/economics/domain/expense-receipt"
import { ExpensesRepository } from "@/modules/economics/repositories/expenses.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

type Input = Parameters<typeof checkExpense>[0] & { removeReceipt?: boolean }

@Injectable()
export class ExpensesService {
  constructor(
    private readonly expenses: ExpensesRepository,
    private readonly access: OrganizationAccessService,
  ) {}

  /** Records an expense; without a date it is today's in Prague. */
  async create(
    user: Identity,
    eventId: string,
    itemId: string | null,
    input: Input,
    file?: UploadedReceipt,
  ): Promise<{ id: string; forecastChange: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expense = this.checked(input, todayInPrague(new Date()))
    const receipt = receiptChange(file, input.removeReceipt)
    if (itemId === null) {
      const { id } = await this.expenses.createUnassigned(eventId, organizationId, expense, receipt)
      return { id, forecastChange: expense.amount }
    }
    const created = await this.expenses.create(itemId, eventId, organizationId, expense, receipt)
    if (!created) throw this.forbidden()
    if (created === "CLOSED") throw this.closed()
    return {
      id: created.id,
      forecastChange: forecastChange(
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
    file?: UploadedReceipt,
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    const receipt = receiptChange(file, input.removeReceipt)
    const result = await this.expenses.update(key, this.checked(input), receipt)
    if (result === "MISSING") throw this.forbidden()
    if (result === "CLOSED") throw this.closed()
    return { id }
  }

  async getReceipt(user: Identity, eventId: string, id: string) {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expense = await this.expenses.findReceipt({ id, eventId, organizationId })
    if (!expense) throw this.forbidden()
    if (!expense.receipt) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return expense.receipt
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

  /** The item has to be reopened before its expenses change (D-212). */
  private closed(): AppException {
    return new AppException(HttpStatus.CONFLICT, "COST_ITEM_CLOSED")
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
