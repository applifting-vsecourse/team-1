import { MAX_COST_AMOUNT_CZK, MAX_COST_NAME_LENGTH } from "@/modules/economics/domain/cost-item"
import { parseDay } from "@/modules/economics/domain/expense"
import { ErrorCode } from "@/shared/errors/error-code"

export type IncomeItemKind = "OTHER" | "CANCELLATION_FEE"

export type IncomeItem = {
  id: string
  name: string
  /** Whole CZK. */
  amount: number
  /** A calendar day, at midnight UTC. */
  date: Date
  kind: IncomeItemKind
  /** The application a cancellation fee belongs to (D-266); null for any other income. */
  application: { id: string; number: number; name: string } | null
}

/** What the organizer enters, for a new income and for a change of one. */
export type IncomeItemInput = Pick<IncomeItem, "name" | "amount" | "date">

/** The input with the name trimmed, or the code of the first thing wrong. */
export const checkIncomeItem = (input: {
  name?: string | null
  amount?: unknown
  date?: string | null
}): { income: IncomeItemInput } | { error: ErrorCode } => {
  const name = input.name?.trim()
  if (!name) return { error: "INCOME_ITEM_NAME_REQUIRED" }
  // The form does not let a longer name be typed, so there is no message of its own.
  if (name.length > MAX_COST_NAME_LENGTH) return { error: "VALIDATION_FAILED" }
  const { amount } = input
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0)
    return { error: "INCOME_ITEM_AMOUNT_INVALID" }
  if (amount > MAX_COST_AMOUNT_CZK) return { error: "INCOME_ITEM_AMOUNT_TOO_HIGH" }
  const date = input.date == null ? null : parseDay(input.date)
  if (!date) return { error: "INCOME_ITEM_DATE_INVALID" }
  return { income: { name, amount, date } }
}

/** A cancellation fee follows its application, so only the application changes it (D-266). */
export const checkIncomeItemChange = ({ kind }: Pick<IncomeItem, "kind">): ErrorCode | null =>
  kind === "CANCELLATION_FEE" ? "INCOME_ITEM_CANCELLATION_FEE" : null
