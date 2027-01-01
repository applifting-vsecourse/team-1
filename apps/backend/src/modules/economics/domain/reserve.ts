import { isClosed, MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { ErrorCode } from "@/shared/errors/error-code"

/** The same limit as an item (D-388). */
export const MAX_RESERVE_AMOUNT_CZK = MAX_COST_AMOUNT_CZK

export type Reserve = {
  id: string
  /** Whole CZK. */
  amount: number
  /** When the reserve was closed; null while it is open (D-212). */
  closedAt: Date | null
}

/** The amount of the reserve, or the code of what is wrong with it. */
export const checkReserve = (input: {
  amount?: unknown
}): { amount: number } | { error: ErrorCode } => {
  const { amount } = input
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0)
    return { error: "COST_RESERVE_AMOUNT_INVALID" }
  if (amount > MAX_RESERVE_AMOUNT_CZK) return { error: "COST_RESERVE_AMOUNT_TOO_HIGH" }
  return { amount }
}

/** Every draw is strictly positive, including draws without an item (D-396). */
export function reserveDeletionError(
  current: Reserve,
  drawn: number,
  originalAmount: number | undefined,
): ErrorCode | null {
  if (drawn > 0) return "COST_RESERVE_HAS_EXPENSES"
  if ("error" in checkReserve({ amount: originalAmount })) return "VALIDATION_FAILED"
  return current.amount === originalAmount ? null : "COST_RESERVE_CHANGED"
}

export type OriginalReserve = { reserveId?: string; originalAmount?: unknown }

export function reserveSaveError(
  current: Reserve | null,
  { reserveId, originalAmount, amount }: OriginalReserve & { amount: number },
): ErrorCode | null {
  if (reserveId === undefined) {
    if (originalAmount !== undefined) return "VALIDATION_FAILED"
    return current ? "COST_RESERVE_CHANGED" : null
  }
  if (!current || current.id !== reserveId) return "FORBIDDEN"
  if (isClosed(current)) return "COST_RESERVE_CLOSED"
  if ("error" in checkReserve({ amount: originalAmount })) return "VALIDATION_FAILED"
  // An identical retry after a lost response already has the desired amount.
  return current.amount === originalAmount || current.amount === amount
    ? null
    : "COST_RESERVE_CHANGED"
}

/** Both assigning an expense to the reserve and taking one out change its draws (D-396). */
export function checkDraw(reserve: Reserve | null): { reserve: Reserve } | { error: ErrorCode } {
  if (!reserve) return { error: "COST_EXPENSE_RESERVE_MISSING" }
  if (reserve.closedAt) return { error: "COST_RESERVE_CLOSED" }
  return { reserve }
}
