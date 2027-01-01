import type { TFunction } from "i18next"
import { z } from "zod"

import type { Language } from "@/i18n"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"

import type { Income } from "@/features/economics/api/costs"

export type IncomeValues = { name: string; amount: string; date: string }

export function incomeSchema(t: TFunction<"economics">, language: Language) {
  return z.object({
    name: z.string().refine((text) => text.trim() !== "", t("dialog.nameRequired")),
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("expense.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
    date: z.string().refine(isIsoDate, t("expense.dateInvalid")),
  })
}

/** A new income starts with today's date. */
export function incomeDefaults(income: Income | undefined, language: Language): IncomeValues {
  return {
    name: income?.name ?? "",
    amount: income ? groupAmount(String(income.amount), language) : "",
    date: income?.date ?? todayIsoInAppZone(),
  }
}
