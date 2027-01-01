import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { ReceiptChanges, ReceiptMetadata } from "@/modules/economics/domain/expense-receipt"
import { Reserve } from "@/modules/economics/domain/reserve"
import { ErrorCode } from "@/shared/errors/error-code"
import { isoDate } from "@/shared/utils/iso-date"

/** The same length as the name of an item (D-265). */
export const MAX_EXPENSE_DESCRIPTION_LENGTH = 200
export type Expense = {
  id: string
  updatedAt: Date
  /** Null stands for an expense without an item. */
  costItemId: string | null
  /** Whole CZK. */
  amount: number
  /** A calendar day, at midnight UTC. */
  date: Date
  description: string | null
  /** Paid from the budget reserve: counted there, not in the item (D-388). */
  fromReserve: boolean
  receipts: ReceiptMetadata[]
  receiptFileName?: string
  receiptContentType?: string
}

/** What the organizer enters, for a new expense and for a change of one. */
export type ExpenseInput = Pick<Expense, "amount" | "date" | "description" | "fromReserve">
export type StoredExpense = ExpenseInput & Pick<Expense, "updatedAt">

export type DrawPreview = { reserveId?: string; reserveBalance?: number }

export type OriginalExpense = {
  originalVersion?: string
  originalFromReserve?: boolean
  originalReserveId?: string
  originalAmount?: number
}

const sameExpense = (current: ExpenseInput, next: ExpenseInput): boolean =>
  current.fromReserve === next.fromReserve &&
  current.amount === next.amount &&
  current.description === next.description &&
  current.date.getTime() === next.date.getTime()

export function expenseVersionError(
  current: Pick<Expense, "updatedAt">,
  version: string | undefined,
): ErrorCode | null {
  if (!version) return "VALIDATION_FAILED"
  return current.updatedAt.toISOString() === version ? null : "COST_EXPENSE_CHANGED"
}

/** A draw's preview excludes the edited expense, so it cannot detect a concurrent correction. */
export function expenseEditError(
  current: StoredExpense,
  edit: ExpenseInput & OriginalExpense & { removeReceiptIds?: string[] },
  currentReserveId?: string,
  pending?: ReceiptChanges,
): ErrorCode | null {
  const involvesReserve = current.fromReserve || edit.fromReserve || edit.originalFromReserve
  if (!involvesReserve) {
    // Older clients editing ordinary expenses predate the version field.
    if (edit.originalVersion === undefined) return null
  } else {
    if (
      current.fromReserve !== edit.fromReserve &&
      current.fromReserve !== edit.originalFromReserve
    )
      return "COST_EXPENSE_SOURCE_CHANGED"
    if (
      typeof edit.originalFromReserve !== "boolean" ||
      !edit.originalVersion ||
      !Number.isSafeInteger(edit.originalAmount) ||
      (edit.originalFromReserve && !edit.originalReserveId)
    )
      return "VALIDATION_FAILED"
    if (
      current.fromReserve &&
      edit.originalFromReserve &&
      currentReserveId !== edit.originalReserveId
    )
      return "COST_EXPENSE_SOURCE_CHANGED"
  }
  if (sameExpense(current, edit)) {
    // A retry must not restore a deleted upload. Discarding an unconfirmed selection by
    // key is still safe: it only undoes that selection from the previous attempt.
    if (
      !pending?.additions.length &&
      pending?.legacy === undefined &&
      !edit.removeReceiptIds?.length
    )
      return null
  } else if (involvesReserve) {
    if (current.fromReserve !== edit.originalFromReserve) return "COST_EXPENSE_SOURCE_CHANGED"
    if (current.amount !== edit.originalAmount) return "COST_EXPENSE_AMOUNT_CHANGED"
  }
  return expenseVersionError(current, edit.originalVersion)
}

/** A replay must not invalidate another dialog. Receipt-only changes must invalidate it. */
export function expenseUpdate(
  current: StoredExpense,
  edit: ExpenseInput,
  pending: ReceiptChanges,
  now: Date,
): StoredExpense | null {
  if (
    sameExpense(current, edit) &&
    !pending.additions.length &&
    !pending.removeIds.length &&
    pending.legacy === undefined
  )
    return null
  // Two writes serialized by the event lock can still land in the same millisecond.
  const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1))
  return { ...edit, updatedAt }
}

export function drawPreviewError(
  preview: DrawPreview,
  reserve: Pick<Reserve, "id" | "amount">,
  drawn: number,
  current?: Pick<Expense, "fromReserve" | "amount">,
): ErrorCode | null {
  if (!preview.reserveId || !Number.isSafeInteger(preview.reserveBalance))
    return "VALIDATION_FAILED"
  // An edit replaces its own draw. A negative balance still matters to the overdraft warning.
  const balance = reserve.amount - drawn + (current?.fromReserve ? current.amount : 0)
  return preview.reserveId === reserve.id && preview.reserveBalance === balance
    ? null
    : "COST_RESERVE_CHANGED"
}

/** A previously recorded draft can only confirm the original write, even after deletion. */
export function expenseDraftReplayError(
  existing: Expense | null,
  costItemId: string | null,
  expense: ExpenseInput,
  receipts: ReceiptChanges,
): ErrorCode | null {
  if (!existing) return "COST_EXPENSE_DELETED"
  // An upload ID includes the selected bytes, so order and IDs suffice to compare attachments.
  const matches =
    existing.costItemId === costItemId &&
    sameExpense(existing, expense) &&
    existing.receipts.length === receipts.additions.length &&
    existing.receipts.every((file, index) => file.id === receipts.additions[index]?.id)
  return matches ? null : "COST_EXPENSE_ALREADY_RECORDED"
}

/** The calendar day written as `yyyy-MM-dd`, or null when it is not a real one. */
export const parseDay = (text: string): Date | null => {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const day = new Date(`${text}T00:00:00.000Z`)
  // `2026-02-31` would roll over to March.
  return Number.isNaN(day.getTime()) || isoDate(day) !== text ? null : day
}

/**
 * The input of an expense with the description trimmed, or the code of the first thing wrong.
 * `defaultDate` is used when no date is sent; without it the date is required.
 */
export const checkExpense = (
  input: {
    amount?: unknown
    date?: string | null
    description?: string | null
    fromReserve?: boolean
  },
  defaultDate?: Date,
): { expense: ExpenseInput } | { error: ErrorCode } => {
  const { amount } = input
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0)
    return { error: "COST_EXPENSE_AMOUNT_INVALID" }
  // The limit of an item (D-265).
  if (amount > MAX_COST_AMOUNT_CZK) return { error: "COST_EXPENSE_AMOUNT_TOO_HIGH" }
  const date = input.date == null ? defaultDate : parseDay(input.date)
  if (!date) return { error: "COST_EXPENSE_DATE_INVALID" }
  const description = input.description?.trim() || null
  // The form does not let a longer description be typed, so there is no message of its own.
  if (description && description.length > MAX_EXPENSE_DESCRIPTION_LENGTH)
    return { error: "VALIDATION_FAILED" }
  return { expense: { amount, date, description, fromReserve: input.fromReserve === true } }
}
