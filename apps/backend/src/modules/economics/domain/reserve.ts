import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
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
