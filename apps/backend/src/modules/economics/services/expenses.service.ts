import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { forecastChange, plannedAmount } from "@/modules/economics/domain/cost-item"
import { checkExpense, ExpenseInput } from "@/modules/economics/domain/expense"
import { CostItemsRepository } from "@/modules/economics/repositories/cost-items.repository"
import { ExpensesRepository } from "@/modules/economics/repositories/expenses.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

type Input = Parameters<typeof checkExpense>[0]

@Injectable()
export class ExpensesService {
  constructor(
    private readonly expenses: ExpensesRepository,
    private readonly items: CostItemsRepository,
    private readonly access: OrganizationAccessService,
  ) {}

  /** Records an expense; without a date it is today's in Prague. */
  async create(
    user: Identity,
    eventId: string,
    itemId: string,
    input: Input,
  ): Promise<{ id: string; forecastChange: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const expense = this.checked(input, todayInPrague(new Date()))
    const created = await this.expenses.create(itemId, eventId, organizationId, expense)
    if (!created) throw this.forbidden()
    const participantCount = await this.items.countParticipations(eventId, organizationId)
    return {
      id: created.id,
      forecastChange: forecastChange(
        plannedAmount(created.item, participantCount),
        created.paidBefore,
        expense.amount,
      ),
    }
  }

  async update(
    user: Identity,
    eventId: string,
    costItemId: string,
    id: string,
    input: Input,
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    if (!(await this.expenses.update(key, this.checked(input)))) throw this.forbidden()
    return { id }
  }

  async delete(user: Identity, eventId: string, costItemId: string, id: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const key = { id, costItemId, eventId, organizationId }
    if (!(await this.expenses.delete(key))) throw this.forbidden()
  }

  /** The rules a new and a changed expense share. */
  private checked(input: Input, defaultDate?: Date): ExpenseInput {
    const checked = checkExpense(input, defaultDate)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return checked.expense
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
