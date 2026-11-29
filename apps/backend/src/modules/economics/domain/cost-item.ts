import { CostCategory } from "@/modules/economics/domain/cost-category"
import { ErrorCode } from "@/shared/errors/error-code"

export type CostCalculation = "FIXED"

/** The largest value the database column holds; no business limit is decided yet. */
export const MAX_COST_AMOUNT_CZK = 2_147_483_647

export type CostItem = {
  id: string
  categoryId: string
  name: string
  calculation: CostCalculation
  amount: number
}

/** What the organizer enters, for a new item and for a change of one. */
export type CostItemInput = { name: string; categoryId: string; amount: number }

export type CostAmounts = { plan: number; forecast: number }

export type CostOverview = {
  itemCount: number
  /** Only categories with an item, in the order of the organization's categories. */
  categories: {
    category: CostCategory
    forecast: number
    items: (CostItem & CostAmounts)[]
  }[]
  total: CostAmounts
}

/** Planned amount of an item (D-211). A fixed item plans exactly its amount. */
export const plannedAmount = (item: Pick<CostItem, "calculation" | "amount">): number => item.amount

/** „Do výsledku“ of an open item: the higher of the plan and the sum of its expenses (D-211). */
export const forecastAmount = (plan: number, expensesTotal = 0): number =>
  Math.max(plan, expensesTotal)

const sum = (amounts: CostAmounts[]): CostAmounts =>
  amounts.reduce(
    (total, { plan, forecast }) => ({
      plan: total.plan + plan,
      forecast: total.forecast + forecast,
    }),
    { plan: 0, forecast: 0 },
  )

/** Groups the items (kept in the given order) by category; every total adds up items (D-211). */
export const costOverview = (categories: CostCategory[], items: CostItem[]): CostOverview => {
  const counted = items.map((item) => {
    const plan = plannedAmount(item)
    return { ...item, plan, forecast: forecastAmount(plan) }
  })
  return {
    itemCount: counted.length,
    categories: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      return own.length ? [{ category, forecast: sum(own).forecast, items: own }] : []
    }),
    total: sum(counted),
  }
}

/** The input of a fixed item with the name trimmed, or the code of the first thing wrong. */
export const checkCostItem = (input: {
  name?: string
  categoryId?: string
  amount?: unknown
}): { item: CostItemInput } | { error: ErrorCode } => {
  const name = input.name?.trim()
  const { categoryId, amount } = input
  if (!name) return { error: "COST_ITEM_NAME_REQUIRED" }
  if (!categoryId) return { error: "COST_ITEM_CATEGORY_REQUIRED" }
  if (
    typeof amount !== "number" ||
    !Number.isInteger(amount) ||
    amount < 0 ||
    amount > MAX_COST_AMOUNT_CZK
  )
    return { error: "COST_ITEM_AMOUNT_INVALID" }
  return { item: { name, categoryId, amount } }
}
