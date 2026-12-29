import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"

import type { CancellationFeeValues } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeForm"

// Figma (Design system v2): Dialog · Zapsat ponechanou částku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28064-21511
export function CancellationFeeFields({
  form,
  isPending,
  onDelete,
}: {
  form: UseFormReturn<CancellationFeeValues>
  isPending: boolean
  onDelete?: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  return (
    <fieldset
      inert={isPending}
      className="flex min-w-0 flex-col gap-4"
    >
      <FormField
        control={form.control}
        name="date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("cancellationFee.dateLabel")}</FormLabel>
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
        control={form.control}
        name="amount"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("cancellationFee.amountLabel")}</FormLabel>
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
                className="h-12 py-0"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="xl"
          className="self-start px-5 text-field-error"
          disabled={isPending}
          onClick={onDelete}
        >
          {t("cancellationFee.deleteLink")}
        </Button>
      ) : null}
    </fieldset>
  )
}
