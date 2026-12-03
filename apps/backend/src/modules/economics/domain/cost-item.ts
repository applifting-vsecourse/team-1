import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { CostCategory } from "@/modules/economics/domain/cost-category"
import { Expense } from "@/modules/economics/domain/expense"
import { ErrorCode } from "@/shared/errors/error-code"

export const COST_CALCULATIONS = ["FIXED", "PER_PARTICIPANT", "PER_COUNT"] as const
export type CostCalculation = (typeof COST_CALCULATIONS)[number]

/** An application in a term counts as a participation in these statuses, in every term (D-215). */
export const COUNTED_PARTICIPATION_STATUSES = ["CONFIRMED", "ARCHIVED"] as const
export const countsParticipation = (status: ApplicationTermStatus): boolean =>
  COUNTED_PARTICIPATION_STATUSES.some((counted) => counted === status)

/** Limits decided by the product manager (issue #814). */
export const MAX_COST_AMOUNT_CZK = 100_000_000
export const MAX_COST_NAME_LENGTH = 200
/** D-262. */
export const MAX_COST_QUANTITY = 100_000
/** Technical: the most participations the totals of an event must stay exact with. */
const MAX_EXACT_PARTICIPATIONS = 1_000_000

export type CostItem = {
  id: string
  categoryId: string
  name: string
  calculation: CostCalculation
  amount: number
  /** Only of a PER_COUNT item. */
  quantity: number | null
}

/** What the organizer enters, for a new item and for a change of one. */
export type CostItemInput = Omit<CostItem, "id">

export type CostAmounts = { plan: number; paid: number; forecast: number }

export type CountedCostItem = CostItem & CostAmounts & { expenses: Expense[] }

export type CostOverview = {
  itemCount: number
  /** Participations the PER_PARTICIPANT items are counted from. */
  participantCount: number
  /** Only categories with an item, in the order of the organization's categories. */
  categories: {
    category: CostCategory
    forecast: number
    items: CountedCostItem[]
  }[]
  unassignedExpenses: {
    /** The default Other category is used in category summaries (D-229). */
    categoryId: string | null
    paid: number
    expenses: Expense[]
  }
  total: CostAmounts
  hasUnassignedExpenses: boolean
  /** Categories with costs, in their order, with the unassigned expenses in Other (D-229). */
  categorySummaries: { category: CostCategory; forecast: number; paid: number }[]
}

/** Planned amount of an item (D-211): its amount, or its unit price × what it is counted by. */
export const plannedAmount = (
  { calculation, amount, quantity }: Pick<CostItem, "calculation" | "amount" | "quantity">,
  participantCount: number,
): number => {
  if (calculation === "PER_PARTICIPANT") return amount * participantCount
  if (calculation === "PER_COUNT") return amount * (quantity ?? 0)
  return amount
}

/** „Do výsledku“ of an open item: the higher of the plan and the sum of its expenses (D-211). */
export const forecastAmount = (plan: number, expensesTotal = 0): number =>
  Math.max(plan, expensesTotal)

const sum = (amounts: CostAmounts[]): CostAmounts =>
  amounts.reduce(
    (total, { plan, paid, forecast }) => ({
      plan: total.plan + plan,
      paid: total.paid + paid,
      forecast: total.forecast + forecast,
    }),
    { plan: 0, paid: 0, forecast: 0 },
  )

/** „Zaplaceno“: the sum of the expenses. */
export const paidAmount = (expenses: Pick<Expense, "amount">[]): number =>
  expenses.reduce((total, { amount }) => total + amount, 0)

/** How much a new expense of an item adds to the costs of the event (D-211). */
export const forecastChange = (plan: number, paidBefore: number, amount: number): number =>
  forecastAmount(plan, paidBefore + amount) - forecastAmount(plan, paidBefore)

/**
 * Groups the items (kept in the given order) by category, with their totals.
 * Unassigned expenses are available separately for consumers that need their own row (D-211).
 * An item keeps its expenses in the given order.
 */
export const costOverview = (
  categories: CostCategory[],
  items: CostItem[],
  participantCount: number,
  expenses: Expense[] = [],
): CostOverview => {
  const counted = items.map((item) => {
    const own = expenses.filter((expense) => expense.costItemId === item.id)
    const plan = plannedAmount(item, participantCount)
    const paid = paidAmount(own)
    return { ...item, plan, paid, forecast: forecastAmount(plan, paid), expenses: own }
  })
  const unassigned = expenses.filter((expense) => expense.costItemId === null)
  const unassignedPaid = paidAmount(unassigned)
  const unassignedAmounts = { plan: 0, paid: unassignedPaid, forecast: unassignedPaid }
  return {
    categorySummaries: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      const { forecast, paid } = sum(
        category.defaultKey === "OTHER" ? [...own, unassignedAmounts] : own,
      )
      return forecast > 0 ? [{ category, forecast, paid }] : []
    }),
    hasUnassignedExpenses: unassigned.length > 0,
    itemCount: counted.length,
    participantCount,
    categories: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      return own.length ? [{ category, forecast: sum(own).forecast, items: own }] : []
    }),
    unassignedExpenses: {
      categoryId: categories.find(({ defaultKey }) => defaultKey === "OTHER")?.id ?? null,
      paid: unassignedPaid,
      expenses: unassigned,
    },
    total: sum([...counted, unassignedAmounts]),
  }
}

/**
 * Whether the totals of an event with these items can be added up exactly, however many
 * participations it gets (up to the technical maximum).
 */
export const hasExactTotals = (
  items: Pick<CostItem, "calculation" | "amount" | "quantity">[],
): boolean =>
  Number.isSafeInteger(
    items.reduce((total, item) => total + plannedAmount(item, MAX_EXACT_PARTICIPATIONS), 0),
  )

const isWholeNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0

/** The input of an item with the name trimmed, or the code of the first thing wrong. */
export const checkCostItem = (input: {
  name?: string
  categoryId?: string
  calculation?: CostCalculation
  amount?: unknown
  quantity?: unknown
}): { item: CostItemInput } | { error: ErrorCode } => {
  const name = input.name?.trim()
  const { categoryId, calculation, amount } = input
  if (!name) return { error: "COST_ITEM_NAME_REQUIRED" }
  // The form does not let a longer name be typed, so there is no message of its own.
  if (name.length > MAX_COST_NAME_LENGTH) return { error: "VALIDATION_FAILED" }
  if (!categoryId) return { error: "COST_ITEM_CATEGORY_REQUIRED" }
  if (!calculation) return { error: "VALIDATION_FAILED" }
  if (!isWholeNumber(amount)) return { error: "COST_ITEM_AMOUNT_INVALID" }
  if (amount > MAX_COST_AMOUNT_CZK) return { error: "COST_ITEM_AMOUNT_TOO_HIGH" }
  // The other calculations have no quantity of their own, whatever was sent.
  let quantity: number | null = null
  if (calculation === "PER_COUNT") {
    if (!isWholeNumber(input.quantity)) return { error: "COST_ITEM_QUANTITY_INVALID" }
    quantity = input.quantity
    if (quantity > MAX_COST_QUANTITY) return { error: "COST_ITEM_QUANTITY_TOO_HIGH" }
  }
  return { item: { name, categoryId, calculation, amount, quantity } }
}
