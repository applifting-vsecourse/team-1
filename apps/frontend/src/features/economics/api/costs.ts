import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { env } from "@/config/env"
import type { Language } from "@/i18n"
import { api, apiErrorCode, HTTPError } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

export const COST_CALCULATIONS = ["FIXED", "PER_PARTICIPANT", "PER_COUNT"] as const

const receiptSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  contentType: z.string(),
})
const expenseSchema = z.object({
  id: z.string(),
  version: z.string().min(1),
  amount: z.number().int(),
  /** `yyyy-MM-dd`. */
  date: z.string(),
  description: z.string().nullable(),
  /** Paid from the budget reserve: counted there, not in the item (D-388). */
  fromReserve: z.boolean().optional(),
  receipts: z.array(receiptSchema).default([]),
})
const reserveSchema = z.object({
  id: z.string(),
  /** Whole CZK, set by the organizer. */
  amount: z.number().int(),
  plan: z.number().int(),
  /** The sum of the draws. */
  paid: z.number().int(),
  /** „Do výsledku“ (D-211, D-212). */
  forecast: z.number().int(),
  /** What is left; 0 once it is spent. */
  remaining: z.number().int(),
  overdrawn: z.number().int(),
  /** Closed (D-212): counts only what was drawn and cannot be changed until it is reopened. */
  closed: z.boolean(),
  saved: z.number().int(),
  /** Oldest day first; each with the item it was drawn for, if any. */
  expenses: z.array(expenseSchema.extend({ costItemId: z.string().nullable() })),
})
const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  calculation: z.enum(COST_CALCULATIONS),
  /** The unit price of a calculated item. */
  amount: z.number().int(),
  /** Only of „price × quantity“. */
  quantity: z.number().int().nullable(),
  /** Only of „price × participants“ (D-215). */
  participantCount: z.number().int().nullable(),
  plan: z.number().int(),
  /** „Zaplaceno“: the sum of the expenses. */
  paid: z.number().int(),
  /** „Do výsledku“: the amount counted into the result (D-211). */
  forecast: z.number().int(),
  /** Closed (D-212): counts only what was paid and cannot be changed until it is reopened. */
  closed: z.boolean(),
  /** „Ušetřeno“: how much a closed item came under its plan, else 0. */
  saved: z.number().int(),
  /** Oldest day first. */
  expenses: z.array(expenseSchema),
})
const incomeSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount: z.number().int(),
  /** `yyyy-MM-dd`. */
  date: z.string(),
  /** A cancellation fee is changed only in the application (D-266). */
  kind: z.enum(["OTHER", "CANCELLATION_FEE"]),
  /** Only a cancellation fee: the application the amount was kept of. */
  application: z.object({ id: z.string(), number: z.number().int(), name: z.string() }).nullable(),
})
const overviewSchema = z.object({
  itemCount: z.number().int(),
  hasUnassignedExpenses: z.boolean().optional(),
  /** Confirmed and archived applications in all terms (D-215). */
  participantCount: z.number().int(),
  /** Categories with items or expenses, in their order. */
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      plan: z.number().int(),
      paid: z.number().int(),
      forecast: z.number().int(),
      items: z.array(itemSchema),
    }),
  ),
  unassignedExpenses: z.object({
    categoryId: z.string().nullable(),
    paid: z.number().int(),
    expenses: z.array(expenseSchema),
  }),
  /** Categories with costs, unassigned expenses included in Other (D-229). */
  categorySummaries: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      forecast: z.number().int(),
      paid: z.number().int(),
    }),
  ),
  /** The row of the reserve: its costs without the draws counted in an item's category (D-388). */
  reserveSummary: z
    .object({ forecast: z.number().int(), paid: z.number().int() })
    .nullable()
    .optional(),
  /** The budget reserve of the event, outside the categories (D-388). */
  reserve: reserveSchema.nullable().optional(),
  /** Oldest day first. */
  incomes: z.array(incomeSchema),
  result: z.object({
    collected: z.number().int(),
    expectedIncome: z.number().int(),
    expectedBalance: z.number().int(),
    otherIncome: z.number().int(),
    costs: z.number().int(),
    paid: z.number().int(),
    remaining: z.number().int(),
    balance: z.number().int(),
    overpayments: z.number().int(),
  }),
  /** What the break-even point counts with (D-216). */
  estimate: z.object({
    /** Whole CZK; null without any term. */
    averagePrice: z.number().int().nullable(),
    priceSource: z.enum(["PARTICIPATIONS", "TERMS"]),
    /** Beds of all terms that are not cancelled. */
    capacity: z.number().int(),
  }),
  total: z.object({
    plan: z.number().int(),
    paid: z.number().int(),
    forecast: z.number().int(),
  }),
})
const categoriesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    /** Which default category this is; null for one of the organizer's own. */
    defaultKey: z.string().nullable(),
    /** The first item keeping the category from being removed. */
    usedBy: z.object({ item: z.string(), event: z.string() }).nullable(),
  }),
)
const savedSchema = z.object({ id: z.string() })
const closingSchema = z.object({ forecastChange: z.number().int() })
const draftSchema = z.object({ expectedId: z.string().min(1) })
const recordedSchema = savedSchema.extend({
  /** How much the new expense added to the costs of the event (D-211). */
  forecastChange: z.number().int(),
  replayed: z.boolean().optional(),
})

export type CostOverview = z.infer<typeof overviewSchema>
export type CostCategory = z.infer<typeof categoriesSchema>[number]
export type CostCalculation = (typeof COST_CALCULATIONS)[number]
/** What the organizer enters, for a new item and for a change of one. */
export type CostItemInput = {
  name: string
  categoryId: string
  calculation: CostCalculation
  amount: number
  quantity: number | null
}
/** A listed item with its category: what the dialogs start from. */
export type ListedCostItem = CostOverview["categories"][number]["items"][number] & {
  categoryId: string
  categoryName: string
}
export type ExpenseReceipt = z.infer<typeof receiptSchema>
export type Expense = z.infer<typeof expenseSchema>
export type Reserve = z.infer<typeof reserveSchema>
export type OriginalReserve = Pick<Reserve, "id" | "amount">
export type ReserveExpense = Reserve["expenses"][number]
/** What the organizer enters, for a new expense and for a change of one. */
export type ExpenseInput = Omit<Expense, "id" | "version" | "receipts"> & {
  reserveId?: string
  reserveBalance?: number
  receipts?: File[]
  draftKey?: string
  receiptKeys?: string[]
  removeReceiptKeys?: string[]
  removeReceiptIds?: string[]
}
type ExpenseUpdate = ExpenseInput & {
  originalVersion: string
  originalFromReserve?: boolean
  originalReserveId?: string
  originalAmount?: number
}

export type Income = z.infer<typeof incomeSchema>
export type IncomeInput = Pick<Income, "name" | "amount" | "date">

// Timeouts and lost responses can reach the form before the server commits the write.
export const isUnconfirmedWrite = (error: Error) =>
  !(error instanceof HTTPError) || error.response.status >= 500 || error.response.status === 408

export const costKeys = {
  items: (eventId: string) => [...eventKeys.detail(eventId), "cost-items"] as const,
  draft: (eventId: string, key: string | null) =>
    [...costKeys.items(eventId), "expense-draft", key] as const,
  overview: (eventId: string, language: Language) =>
    [...costKeys.items(eventId), language] as const,
  categories: (eventId: string) => [...eventKeys.detail(eventId), "cost-categories"] as const,
  categoryList: (eventId: string, language: Language) =>
    [...costKeys.categories(eventId), language] as const,
}

export const expenseDraftQueryOptions = (eventId: string, key: string | null) =>
  queryOptions({
    queryKey: costKeys.draft(eventId, key),
    enabled: key !== null,
    queryFn: async () =>
      draftSchema.parse(await api.get(`organizer/events/${eventId}/expense-drafts/${key}`).json()),
  })

const loadOverview = async (eventId: string) =>
  overviewSchema.parse(await api.get(`organizer/events/${eventId}/cost-items`).json())

// Names of the default categories follow Accept-Language, so the language is part of the keys.
export const costOverviewQueryOptions = (eventId: string, language: Language) =>
  queryOptions({
    queryKey: costKeys.overview(eventId, language),
    queryFn: () => loadOverview(eventId),
  })

export const costCategoriesQueryOptions = (eventId: string, language: Language) =>
  queryOptions({
    queryKey: costKeys.categoryList(eventId, language),
    queryFn: async () =>
      categoriesSchema.parse(await api.get(`organizer/events/${eventId}/cost-categories`).json()),
  })

export const createCostItem = async (eventId: string, item: CostItemInput) =>
  savedSchema.parse(await api.post(`organizer/events/${eventId}/cost-items`, { json: item }).json())

export const updateCostItem = async (eventId: string, itemId: string, item: CostItemInput) =>
  savedSchema.parse(
    await api.put(`organizer/events/${eventId}/cost-items/${itemId}`, { json: item }).json(),
  )

/** `confirmed` is what the organizer saw in the dialog; the API refuses when it no longer holds. */
export const deleteCostItem = async (
  eventId: string,
  itemId: string,
  confirmed: { count: number; total: number },
) => {
  await api.delete(`organizer/events/${eventId}/cost-items/${itemId}`, {
    searchParams: { expenseCount: confirmed.count, expenseTotal: confirmed.total },
  })
}

export const setCostItemClosed = async (eventId: string, itemId: string, isClosed: boolean) => {
  const path = `organizer/events/${eventId}/cost-items/${itemId}/${isClosed ? "close" : "reopen"}`
  return closingSchema.parse(await api.post(path).json()).forecastChange
}

const reservePath = (eventId: string) => `organizer/events/${eventId}/economics/reserve`

export const saveReserve = async (eventId: string, amount: number, original?: OriginalReserve) => {
  const json = { amount, reserveId: original?.id, originalAmount: original?.amount }
  return savedSchema.parse(await api.put(reservePath(eventId), { json }).json())
}

export const setReserveClosed = async (eventId: string, reserveId: string, isClosed: boolean) => {
  const path = `${reservePath(eventId)}/${isClosed ? "close" : "reopen"}`
  return closingSchema.parse(await api.post(path, { searchParams: { reserveId } }).json())
    .forecastChange
}

export const deleteReserve = async (eventId: string, original: OriginalReserve) => {
  await api.delete(reservePath(eventId), {
    searchParams: { reserveId: original.id, originalAmount: original.amount },
  })
}

const expensesPath = (eventId: string, itemId: string | null) => {
  const event = `organizer/events/${eventId}`
  return itemId === null ? `${event}/expenses` : `${event}/cost-items/${itemId}/expenses`
}

const RECEIPT_TRANSFER_TIMEOUT_MS = 120_000

const expenseRequest = ({ receipts, ...expense }: ExpenseInput) => {
  if (!receipts?.length) return { json: expense }
  const body = new FormData()
  body.set("payload", JSON.stringify(expense))
  for (const file of receipts) body.append("receipts", file, file.name)
  // Allow another minute per MiB for slow mobile uplinks, plus the processing window.
  const bytes = receipts.reduce((sum, file) => sum + file.size, 0)
  return {
    body,
    timeout: RECEIPT_TRANSFER_TIMEOUT_MS + Math.ceil((bytes * 60_000) / (1024 * 1024)),
  }
}

const expenseReceiptPath = (eventId: string, expenseId: string, receiptId: string) =>
  `organizer/events/${encodeURIComponent(eventId)}/expenses/${encodeURIComponent(expenseId)}/receipts/${encodeURIComponent(receiptId)}`

export const expenseReceiptUrl = (eventId: string, expenseId: string, receiptId: string) =>
  new URL(
    expenseReceiptPath(eventId, expenseId, receiptId),
    `${env.VITE_API_URL.replace(/\/$/, "")}/`,
  )

const requestExpenseReceipt = (
  eventId: string,
  expenseId: string,
  receiptId: string,
  signal: AbortSignal,
) =>
  api.get(expenseReceiptPath(eventId, expenseId, receiptId), {
    signal,
    timeout: RECEIPT_TRANSFER_TIMEOUT_MS,
  })

export const readExpenseReceipt = (
  eventId: string,
  expenseId: string,
  receiptId: string,
  signal: AbortSignal,
) => requestExpenseReceipt(eventId, expenseId, receiptId, signal).blob()

export async function fetchReceiptDownload(
  eventId: string,
  expenseId: string,
  receiptId: string,
  signal: AbortSignal,
) {
  const response = await requestExpenseReceipt(eventId, expenseId, receiptId, signal)
  const blob = await response.blob()
  const encodedName = /filename\*=UTF-8''([^;]+)/i.exec(
    response.headers.get("Content-Disposition") ?? "",
  )?.[1]
  const fallbackNames: Partial<Record<string, string>> = {
    "image/jpeg": "receipt.jpg",
    "image/png": "receipt.png",
    "application/pdf": "receipt.pdf",
  }
  const fallbackName = fallbackNames[blob.type]
  if (!fallbackName) throw new Error("Unsupported receipt media type")
  const fileName = encodedName ? decodeURIComponent(encodedName) : fallbackName
  return { blob, fileName }
}

export const createExpense = async (
  eventId: string,
  itemId: string | null,
  expense: ExpenseInput,
) =>
  recordedSchema.parse(
    await api.post(expensesPath(eventId, itemId), expenseRequest(expense)).json(),
  )

export const updateExpense = async (
  eventId: string,
  itemId: string | null,
  expenseId: string,
  expense: ExpenseUpdate,
) => {
  const save = async (input: ExpenseUpdate) =>
    savedSchema.parse(
      await api.put(`${expensesPath(eventId, itemId)}/${expenseId}`, expenseRequest(input)).json(),
    )
  try {
    return await save(expense)
  } catch (error) {
    const removed = expense.removeReceiptIds
    if (!removed?.length || apiErrorCode(error) !== "FORBIDDEN") throw error
    // A concurrent edit or a lost response may have already removed some stored receipts.
    const current = await loadOverview(eventId)
    const expenses =
      itemId === null
        ? current.unassignedExpenses.expenses
        : current.categories
            .flatMap((category) => category.items)
            .find((item) => item.id === itemId)?.expenses
    // A previous attempt may also have moved the expense into or out of the reserve.
    const stored =
      expenses?.find((entry) => entry.id === expenseId) ??
      current.reserve?.expenses.find(
        (entry) => entry.id === expenseId && entry.costItemId === itemId,
      )
    if (!stored) throw error
    const remaining = removed.filter((id) => stored.receipts.some((file) => file.id === id))
    if (remaining.length === removed.length) throw error
    return save({ ...expense, removeReceiptIds: remaining })
  }
}

export const deleteExpense = async (
  eventId: string,
  itemId: string | null,
  { id, version }: Pick<Expense, "id" | "version">,
) => {
  await api.delete(`${expensesPath(eventId, itemId)}/${id}`, { searchParams: { version } })
}

const incomesPath = (eventId: string) => `organizer/events/${eventId}/incomes`

export const createIncome = async (eventId: string, income: IncomeInput) =>
  savedSchema.parse(await api.post(incomesPath(eventId), { json: income }).json())

export const updateIncome = async (eventId: string, incomeId: string, income: IncomeInput) =>
  savedSchema.parse(await api.put(`${incomesPath(eventId)}/${incomeId}`, { json: income }).json())

export const deleteIncome = async (eventId: string, incomeId: string) => {
  await api.delete(`${incomesPath(eventId)}/${incomeId}`)
}
