import type { TFunction } from "i18next"
import { z } from "zod"

import type { Language } from "@/i18n"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"

import type { Expense } from "@/features/economics/api/costs"

export type ExpenseValues = {
  amount: string
  date: string
  description: string
  fromReserve: boolean
}

export function expenseSchema(t: TFunction<"economics">, language: Language) {
  return z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("expense.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
    date: z.string().refine(isIsoDate, t("expense.dateInvalid")),
    description: z.string(),
    fromReserve: z.boolean(),
  })
}

/** A new expense starts with today's date, and from the reserve when it was opened there. */
export function expenseDefaults(
  expense: Expense | undefined,
  language: Language,
  isFromReserve = false,
): ExpenseValues {
  return {
    amount: expense ? groupAmount(String(expense.amount), language) : "",
    date: expense?.date ?? todayIsoInAppZone(),
    description: expense?.description ?? "",
    fromReserve: expense ? Boolean(expense.fromReserve) : isFromReserve,
  }
}
