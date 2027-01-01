import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  checkCostItem,
  closingChange,
  CostItemInput,
  CostOverview,
  costOverview,
  countsParticipation,
  isClosed,
  paidAmount,
  plannedAmount,
  PlannedCost,
} from "@/modules/economics/domain/cost-item"
import { Estimate, estimate } from "@/modules/economics/domain/estimate"
import { eventResult, EventResult } from "@/modules/economics/domain/event-result"
import { IncomeItem } from "@/modules/economics/domain/income-item"
import { checkDraw } from "@/modules/economics/domain/reserve"
import { CostCategoriesRepository } from "@/modules/economics/repositories/cost-categories.repository"
import { CostItemsRepository } from "@/modules/economics/repositories/cost-items.repository"
import { ExpensesRepository } from "@/modules/economics/repositories/expenses.repository"
import { IncomeItemsRepository } from "@/modules/economics/repositories/income-items.repository"
import { ReserveRepository } from "@/modules/economics/repositories/reserve.repository"
import { CostTotalsService } from "@/modules/economics/services/cost-totals.service"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class CostItemsService {
  constructor(
    private readonly items: CostItemsRepository,
    private readonly categories: CostCategoriesRepository,
    private readonly expenses: ExpensesRepository,
    private readonly incomeItems: IncomeItemsRepository,
    private readonly reserves: ReserveRepository,
    private readonly totals: CostTotalsService,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async overview(
    user: Identity,
    eventId: string,
  ): Promise<CostOverview & { result: EventResult; estimate: Estimate; incomes: IncomeItem[] }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const [categories, items, terms, expenses, incomes, estimateTerms, reserve] =
      await this.unitOfWork.readSnapshot((tx) =>
        Promise.all([
          this.categories.findByEvent(eventId, organizationId, tx),
          this.items.findByEvent(eventId, organizationId, tx),
          this.items.findTermPayments(eventId, organizationId, tx),
          this.expenses.findByEvent(eventId, organizationId, tx),
          this.incomeItems.findByEvent(eventId, organizationId, tx),
          this.items.findEstimateTerms(eventId, organizationId, tx),
          this.reserves.findByEvent(eventId, organizationId, tx),
        ]),
      )
    const participantCount = terms.filter(({ status }) => countsParticipation(status)).length
    const overview = costOverview(categories, items, participantCount, expenses, reserve)
    return {
      ...overview,
      incomes,
      result: eventResult(terms, overview.total, incomes),
      estimate: estimate(terms, estimateTerms),
    }
  }

  async create(
    user: Identity,
    eventId: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const item = await this.checked(eventId, organizationId, input)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const others = await this.items.findByEvent(eventId, organizationId, tx)
      await this.assertSavable(eventId, organizationId, item, others, tx)
      return this.items.insert(eventId, organizationId, item, tx)
    })
  }

  async update(
    user: Identity,
    eventId: string,
    id: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const item = await this.checked(eventId, organizationId, input)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const items = await this.items.findByEvent(eventId, organizationId, tx)
      const current = items.find((row) => row.id === id)
      if (!current) throw this.forbidden()
      if (current.closedAt) throw this.closed()
      const others = items.filter((row) => row.id !== id)
      await this.assertSavable(eventId, organizationId, { ...item, id }, others, tx)
      await this.items.update(id, eventId, organizationId, item, tx)
    })
    return { id }
  }

  async setClosed(
    user: Identity,
    eventId: string,
    id: string,
    closed: boolean,
  ): Promise<{ forecastChange: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.expenses.loadItem({ costItemId: id, eventId, organizationId }, tx)
      if (!current) throw this.forbidden()
      const { item, participantCount, paidBefore } = current
      const wasClosed = isClosed(item)
      if (wasClosed === closed) return { forecastChange: 0 }
      if (!closed) {
        const items = await this.items.findByEvent(eventId, organizationId, tx)
        await this.totals.assertExact(tx, eventId, organizationId, {
          items: items.map((row) => (row.id === id ? { ...row, closedAt: null } : row)),
        })
      }
      const plan = plannedAmount(item, participantCount)
      const forecastChange = closingChange(plan, paidBefore, wasClosed, closed)
      await this.items.setClosed(tx, id, eventId, organizationId, closed ? new Date() : null)
      return { forecastChange }
    })
  }

  async delete(
    user: Identity,
    eventId: string,
    id: string,
    confirmed: { expenseCount: number; expenseTotal: number },
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const item = await this.items.findForDeletion(tx, id, eventId, organizationId)
      if (!item) throw this.forbidden()
      if (item.closedAt) throw this.closed()
      // Deleting an item deletes all its expenses, including draws listed under the reserve.
      if (item.expenses.some((expense) => expense.fromReserve)) {
        const checked = checkDraw(await this.reserves.findByEvent(eventId, organizationId, tx))
        if ("error" in checked) throw new AppException(HttpStatus.CONFLICT, checked.error)
      }
      const count = item.expenses.length
      const total = paidAmount(item.expenses)
      if (count !== confirmed.expenseCount || total !== confirmed.expenseTotal)
        throw new AppException(HttpStatus.CONFLICT, "COST_ITEM_EXPENSES_CHANGED", undefined, {
          count: String(count),
          total: String(total),
        })
      await this.items.delete(tx, id, eventId, organizationId)
    })
  }

  /** The rules a new and a changed item share. */
  private async checked(
    eventId: string,
    organizationId: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<CostItemInput> {
    const checked = checkCostItem(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    // A category of another event answers like a missing one: 403, no content.
    const categories = await this.categories.findByEvent(eventId, organizationId)
    if (!categories.some((category) => category.id === checked.item.categoryId))
      throw this.forbidden()
    return checked.item
  }

  /** Whether the event may have this new or changed item next to the others. */
  private async assertSavable(
    eventId: string,
    organizationId: string,
    item: PlannedCost,
    others: PlannedCost[],
    tx: Transaction,
  ): Promise<void> {
    await this.totals.assertExact(tx, eventId, organizationId, { items: [...others, item] })
    if (!(await this.items.holdCategory(item.categoryId, eventId, organizationId, tx)))
      throw new AppException(HttpStatus.CONFLICT, "COST_CATEGORY_REMOVED")
  }

  /** The item has to be reopened before it is changed (D-212). */
  private closed(): AppException {
    return new AppException(HttpStatus.CONFLICT, "COST_ITEM_CLOSED")
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
