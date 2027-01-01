import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"

import type { CostCalculation, ListedCostItem } from "@/features/economics/api/costs"
import {
  costItemDefaults,
  costItemSchema,
  type CostItemValues,
} from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

/** The form of a cost item, remembering the price typed for each calculation. */
export function useCostItemForm(item: ListedCostItem | undefined) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const form = useForm<CostItemValues>({
    resolver: (values, context, options) =>
      zodResolver(costItemSchema(values.calculation, t, language))(values, context, options),
    defaultValues: costItemDefaults(item, language),
  })
  const calculation = useWatch({ control: form.control, name: "calculation" })
  // Prices as typed, per calculation. One without its own keeps the price in the field (D-262).
  const typedPrices = useRef<Partial<Record<CostCalculation, string>>>(
    item ? { [item.calculation]: String(item.amount) } : {},
  )
  const rememberPrice = (price: string) => {
    typedPrices.current[calculation] = price
  }
  const showPriceOf = (next: CostCalculation) => {
    const price = typedPrices.current[next] ?? form.getValues("amount")
    // After a save attempt every shown price is checked: the one left behind says nothing about it.
    form.setValue("amount", groupAmount(price, language), {
      shouldValidate: form.formState.isSubmitted,
    })
  }
  return { form, calculation, rememberPrice, showPriceOf }
}
