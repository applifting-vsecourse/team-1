import type { TFunction } from "i18next"
import { z } from "zod"

import type { Language } from "@/i18n"
import { groupAmount, MAX_AMOUNT_CZK, MAX_QUANTITY, parseAmount } from "@/lib/amount"

import {
  COST_CALCULATIONS,
  type CostCalculation,
  type ListedCostItem,
} from "@/features/economics/api/costs"

export type CostItemValues = {
  name: string
  categoryId: string
  calculation: CostCalculation
  amount: string
  quantity: string
}

export function costItemSchema(
  calculation: CostCalculation,
  t: TFunction<"economics">,
  language: Language,
) {
  const wholeNumber = (message: string) =>
    z.string().refine((text) => parseAmount(text, language) !== null, message)
  return z.object({
    name: z.string().trim().min(1, t("dialog.nameRequired")),
    categoryId: z.string().min(1, t("dialog.categoryRequired")),
    calculation: z.enum(COST_CALCULATIONS),
    amount: wholeNumber(t("dialog.amountInvalid")).refine(
      (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
      t("dialog.amountTooHigh"),
    ),
    // A quantity left in a hidden field is not checked.
    quantity:
      calculation === "PER_COUNT"
        ? wholeNumber(t("dialog.quantityInvalid")).refine(
            (text) => (parseAmount(text, language) ?? 0) <= MAX_QUANTITY,
            t("dialog.quantityTooHigh"),
          )
        : z.string(),
  })
}

export function costItemDefaults(
  item: ListedCostItem | undefined,
  language: Language,
): CostItemValues {
  return {
    name: item?.name ?? "",
    categoryId: item?.categoryId ?? "",
    calculation: item?.calculation ?? "FIXED",
    amount: item ? groupAmount(String(item.amount), language) : "",
    quantity: item?.quantity == null ? "" : groupAmount(String(item.quantity), language),
  }
}
