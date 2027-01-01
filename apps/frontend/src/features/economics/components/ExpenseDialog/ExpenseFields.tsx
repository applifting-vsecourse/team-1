import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount, groupAmountInput } from "@/lib/amount"

import { AmountInput } from "@/features/economics/components/AmountInput"
import type { ExpenseValues } from "@/features/economics/components/ExpenseDialog/lib/expense-form"

export function ExpenseFields({ control }: { control: Control<ExpenseValues> }) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  return (
    <>
      <FormField
        control={control}
        name="amount"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("expense.amountLabel")}</FormLabel>
            <FormControl>
              <AmountInput
                language={language}
                {...field}
                onChange={(event) => {
                  groupAmountInput(event, field.value, language)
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
                className="h-12 py-0"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("expense.dateLabel")}</FormLabel>
            <FormControl>
              <DateField
                {...field}
                aria-required
                isCompact
                className="h-12 py-0 pr-12"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("expense.descriptionLabel")}</FormLabel>
            <FormControl>
              <Input
                {...field}
                autoComplete="off"
                maxLength={200}
                placeholder={t("expense.descriptionPlaceholder")}
                className="h-12 py-0"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
