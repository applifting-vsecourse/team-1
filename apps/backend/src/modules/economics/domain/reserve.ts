import { forecastAmount, isClosed, MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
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
export const reserveDeletionError = (drawn: number): ErrorCode | null =>
  drawn > 0 ? "COST_RESERVE_HAS_EXPENSES" : null

// An add dialog must not overwrite a concurrent creation, nor an edit recreate a deleted reserve.
export function reserveSaveError(current: Reserve | null, reserveId?: string): ErrorCode | null {
  if (reserveId === undefined) return current ? "COST_RESERVE_CHANGED" : null
  if (!current || current.id !== reserveId) return "FORBIDDEN"
  return isClosed(current) ? "COST_RESERVE_CLOSED" : null
}

export function reserveClosingChange(reserve: Reserve, drawn: number, closed: boolean): number {
  return (
    forecastAmount(reserve.amount, drawn, closed) -
    forecastAmount(reserve.amount, drawn, isClosed(reserve))
  )
}

/** Both assigning an expense to the reserve and taking one out change its draws (D-396). */
export function checkDraw(reserve: Reserve | null): { reserve: Reserve } | { error: ErrorCode } {
  if (!reserve) return { error: "COST_EXPENSE_RESERVE_MISSING" }
  if (reserve.closedAt) return { error: "COST_RESERVE_CLOSED" }
  return { reserve }
}
