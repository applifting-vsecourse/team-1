import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"

import type { IncomeValues } from "@/features/economics/components/IncomeCard/IncomeDialog/lib/income-form"

export function IncomeFields({ control }: { control: Control<IncomeValues> }) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  return (
    <>
      <FormField
        control={control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("dialog.nameLabel")}</FormLabel>
            <FormControl>
              <Input
                {...field}
                aria-required
                autoComplete="off"
                maxLength={200}
                placeholder={t("income.namePlaceholder")}
                className="h-12 py-0"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="amount"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("dialog.amountLabel")}</FormLabel>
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
    </>
  )
}
