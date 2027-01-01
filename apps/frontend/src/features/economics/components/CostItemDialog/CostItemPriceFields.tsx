import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount, groupAmountInput } from "@/lib/amount"

import type { CostCalculation } from "@/features/economics/api/costs"
import { AmountInput } from "@/features/economics/components/AmountInput"
import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

const PRICE_LABELS = {
  FIXED: "dialog.amountLabel",
  PER_PARTICIPANT: "dialog.participantPriceLabel",
  PER_COUNT: "dialog.unitPriceLabel",
} as const

/** The price of the chosen calculation and, for „price × quantity“, the quantity. */
export function CostItemPriceFields({
  control,
  calculation,
  onPriceTyped,
}: {
  control: Control<CostItemValues>
  calculation: CostCalculation
  onPriceTyped: (price: string) => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-3">
      <FormField
        control={control}
        name="amount"
        render={({ field }) => (
          <FormItem className="w-full sm:flex-1">
            <FormLabel>{t(PRICE_LABELS[calculation])}</FormLabel>
            <FormControl>
              <AmountInput
                language={language}
                {...field}
                onChange={(event) => {
                  groupAmountInput(event, field.value, language)
                  onPriceTyped(event.target.value)
                  field.onChange(event)
                }}
                onBlur={() => {
                  field.onChange(groupAmount(field.value, language))
                  field.onBlur()
                }}
                aria-required
                autoComplete="off"
                inputMode="numeric"
                placeholder="0"
                className="h-control py-0"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      {calculation === "PER_COUNT" ? (
        <FormField
          control={control}
          name="quantity"
          render={({ field }) => (
            <FormItem className="w-full sm:flex-1">
              <FormLabel>{t("dialog.quantityLabel")}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  onBlur={() => {
                    field.onChange(groupAmount(field.value, language))
                    field.onBlur()
                  }}
                  aria-required
                  autoComplete="off"
                  inputMode="numeric"
                  className="h-control py-0"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}
    </div>
  )
}
