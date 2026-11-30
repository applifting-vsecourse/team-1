import { CostCategory } from "@/modules/economics/domain/cost-category"
import { ErrorCode } from "@/shared/errors/error-code"

export const COST_CALCULATIONS = ["FIXED", "PER_PARTICIPANT", "PER_COUNT"] as const
export type CostCalculation = (typeof COST_CALCULATIONS)[number]

/** An application in a term counts as a participation in these statuses, in every term (D-215). */
export const COUNTED_PARTICIPATION_STATUSES = ["CONFIRMED", "ARCHIVED"] as const

/** Limits decided by the product manager (issue #814). */
export const MAX_COST_AMOUNT_CZK = 100_000_000
export const MAX_COST_NAME_LENGTH = 200
// Technical only (the column is a 32-bit integer); a business limit is an open question (#817).
const MAX_STORABLE_QUANTITY = 2_147_483_647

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

export type CostAmounts = { plan: number; forecast: number }

export type CostOverview = {
  itemCount: number
  /** Participations the PER_PARTICIPANT items are counted from. */
  participantCount: number
  /** Only categories with an item, in the order of the organization's categories. */
  categories: {
    category: CostCategory
    forecast: number
    items: (CostItem & CostAmounts)[]
  }[]
  total: CostAmounts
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
    (total, { plan, forecast }) => ({
      plan: total.plan + plan,
      forecast: total.forecast + forecast,
    }),
    { plan: 0, forecast: 0 },
  )

/** Groups the items (kept in the given order) by category; every total adds up items (D-211). */
export const costOverview = (
  categories: CostCategory[],
  items: CostItem[],
  participantCount: number,
): CostOverview => {
  const counted = items.map((item) => {
    const plan = plannedAmount(item, participantCount)
    return { ...item, plan, forecast: forecastAmount(plan) }
  })
  return {
    itemCount: counted.length,
    participantCount,
    categories: categories.flatMap((category) => {
      const own = counted.filter((item) => item.categoryId === category.id)
      return own.length ? [{ category, forecast: sum(own).forecast, items: own }] : []
    }),
    total: sum(counted),
  }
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
    // Technical only: what cannot be stored or counted exactly.
    if (quantity > MAX_STORABLE_QUANTITY || !Number.isSafeInteger(amount * quantity))
      return { error: "VALIDATION_FAILED" }
  }
  return { item: { name, categoryId, calculation, amount, quantity } }
}
