import {
  ApplicationTermStatus,
  COUNTED_PARTICIPATION_STATUSES,
} from "@/modules/applications/domain/evaluation"
import { CostCategory } from "@/modules/economics/domain/cost-category"
import { Expense } from "@/modules/economics/domain/expense"
import { Reserve } from "@/modules/economics/domain/reserve"
import { ErrorCode } from "@/shared/errors/error-code"

export const COST_CALCULATIONS = ["FIXED", "PER_PARTICIPANT", "PER_COUNT"] as const
export type CostCalculation = (typeof COST_CALCULATIONS)[number]

export const countsParticipation = (status: ApplicationTermStatus): boolean =>
  COUNTED_PARTICIPATION_STATUSES.includes(status)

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
  /** When the item was closed; null while it is open (D-212). */
  closedAt: Date | null
}

/** What the organizer enters, for a new item and for a change of one. */
export type CostItemInput = Omit<CostItem, "id" | "closedAt">

export type CostAmounts = { plan: number; paid: number; forecast: number }

export type CountedCostItem = CostItem &
  CostAmounts & {
    expenses: Expense[]
    /** What a closed item saved against its plan; 0 for an open one and for one not under plan. */
    saved: number
  }

/** The budget reserve with what was drawn from it (D-388). */
export type CountedReserve = Reserve &
  CostAmounts & {
    /** What is left of the amount; 0 once it is spent. */
    remaining: number
    /** By how much the draws exceed the amount; 0 otherwise. */
    overdrawn: number
    closed: boolean
    /** What a closed reserve saved against its amount. */
    saved: number
    /** The expenses paid from it, with or without an item. */
    expenses: Expense[]
  }

export type CostOverview = {
  itemCount: number
  /** Participations the PER_PARTICIPANT items are counted from. */
  participantCount: number
  /** Categories with items or expenses, in the order of the organization's categories. */
  categories: (CostAmounts & { category: CostCategory; items: CountedCostItem[] })[]
  unassignedExpenses: {
    /** The default Other category is used in category summaries (D-229). */
    categoryId: string | null
    paid: number
    expenses: Expense[]
  }
  total: CostAmounts
  reserve: CountedReserve | null
  /**
   * The row of the reserve in the category summaries: its costs without the draws made for an
   * item, which are counted in the item's category. Null when there is nothing to show.
   */
  reserveSummary: { forecast: number; paid: number } | null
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

export const isClosed = ({ closedAt }: Pick<CostItem, "closedAt">): boolean => closedAt !== null

/**
 * „Do výsledku“ of an item: the higher of the plan and the sum of its expenses while it is open
 * (D-211); only the sum of its expenses once it is closed, even 0 CZK (D-212).
 */
export const forecastAmount = (plan: number, expensesTotal = 0, closed = false): number =>
  closed ? expensesTotal : Math.max(plan, expensesTotal)

export const closingChange = (
  plan: number,
  paid: number,
  wasClosed: boolean,
  closed: boolean,
): number => forecastAmount(plan, paid, closed) - forecastAmount(plan, paid, wasClosed)

/** „Ušetřeno“: how much a closed item came under its plan. */
export const savedAmount = (plan: number, paid: number, closed: boolean): number =>
  closed ? Math.max(plan - paid, 0) : 0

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
export const forecastChange = (
  plan: number,
  paidBefore: number,
  amount: number,
  closed = false,
): number =>
  forecastAmount(plan, paidBefore + amount, closed) - forecastAmount(plan, paidBefore, closed)

/**
 * Groups the items (kept in the given order) by category, with their totals.
 * Unassigned expenses are available separately for consumers that need their own row (D-211).
 * An item keeps its expenses in the given order.
 */
export const costOverview = (
  categories: CostCategory[],
  items: CostItem[],
  participantCount: number,
  allExpenses: Expense[] = [],
  reserve: Reserve | null = null,
): CostOverview => {
  // An expense paid from the reserve is counted there only, never in its item (D-388).
  const draws = allExpenses.filter((expense) => expense.fromReserve)
  const expenses = allExpenses.filter((expense) => !expense.fromReserve)
  const counted = items.map((item) => {
    const own = expenses.filter((expense) => expense.costItemId === item.id)
    const plan = plannedAmount(item, participantCount)
    const paid = paidAmount(own)
    const closed = isClosed(item)
    return {
      ...item,
      plan,
      paid,
      forecast: forecastAmount(plan, paid, closed),
      saved: savedAmount(plan, paid, closed),
      expenses: own,
    }
  })
  const unassigned = expenses.filter((expense) => expense.costItemId === null)
  const unassignedPaid = paidAmount(unassigned)
  const unassignedAmounts = { plan: 0, paid: unassignedPaid, forecast: unassignedPaid }
  const unassignedCategoryId =
    categories.find(({ defaultKey }) => defaultKey === "OTHER")?.id ?? null
  const countedReserve = reserve && countReserve(reserve, draws)
  const categoryOfItem = new Map(items.map((item) => [item.id, item.categoryId]))
  const drawsForItems = draws.filter(
    ({ costItemId }) => costItemId && categoryOfItem.has(costItemId),
  )
  const reserveRest = countedReserve && {
    forecast: countedReserve.forecast - paidAmount(drawsForItems),
    paid: countedReserve.paid - paidAmount(drawsForItems),
  }
  return {
    categorySummaries: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      const drawn = paidAmount(
        drawsForItems.filter(
          ({ costItemId }) => categoryOfItem.get(costItemId ?? "") === category.id,
        ),
      )
      const { forecast, paid } = sum([
        ...(category.defaultKey === "OTHER" ? [...own, unassignedAmounts] : own),
        { plan: 0, paid: drawn, forecast: drawn },
      ])
      return forecast > 0 ? [{ category, forecast, paid }] : []
    }),
    reserve: countedReserve,
    reserveSummary: reserveRest && reserveRest.forecast > 0 ? reserveRest : null,
    hasUnassignedExpenses: unassigned.length > 0,
    itemCount: counted.length,
    participantCount,
    categories: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      const includesUnassigned = category.id === unassignedCategoryId && unassigned.length > 0
      if (!own.length && !includesUnassigned) return []
      const totals = sum(includesUnassigned ? [...own, unassignedAmounts] : own)
      return [{ category, ...totals, items: own }]
    }),
    unassignedExpenses: {
      categoryId: unassignedCategoryId,
      paid: unassignedPaid,
      expenses: unassigned,
    },
    total: sum([...counted, unassignedAmounts, ...(countedReserve ? [countedReserve] : [])]),
  }
}

/** The reserve counted like an item: a fixed plan that its draws can exceed (D-388, D-211). */
const countReserve = (reserve: Reserve, draws: Expense[]): CountedReserve => {
  const plan = reserve.amount
  const paid = paidAmount(draws)
  const closed = isClosed(reserve)
  return {
    ...reserve,
    plan,
    paid,
    forecast: forecastAmount(plan, paid, closed),
    remaining: Math.max(plan - paid, 0),
    overdrawn: Math.max(paid - plan, 0),
    closed,
    saved: savedAmount(plan, paid, closed),
    expenses: draws,
  }
}

export type ExpenseAmount = Pick<Expense, "costItemId" | "fromReserve" | "amount">
export type PlannedCost = CostItemInput & Partial<Pick<CostItem, "id" | "closedAt">>
export type PlannedReserve = Pick<Reserve, "amount"> & Partial<Pick<Reserve, "closedAt">>

// The plan includes closed rows. The forecast can exceed it through overdrafts and
// unassigned expenses. Both must stay exact even at the technical participation limit.
export function hasExactTotals(
  items: PlannedCost[],
  reserve: PlannedReserve | null,
  expenses: ExpenseAmount[],
): boolean {
  const paid = new Map<string | null, number>()
  let drawn = 0
  for (const { costItemId, fromReserve, amount } of expenses) {
    if (fromReserve) drawn += amount
    else paid.set(costItemId, (paid.get(costItemId) ?? 0) + amount)
  }
  let plan = reserve?.amount ?? 0
  let forecast = forecastAmount(plan, drawn, Boolean(reserve?.closedAt)) + (paid.get(null) ?? 0)
  for (const item of items) {
    const amount = plannedAmount(item, MAX_EXACT_PARTICIPATIONS)
    plan += amount
    forecast += forecastAmount(amount, item.id ? paid.get(item.id) : 0, Boolean(item.closedAt))
  }
  // Every row's forecast covers its paid amount, and all amounts are non-negative.
  return Number.isSafeInteger(plan) && Number.isSafeInteger(forecast)
}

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
