import { useId } from "react"
import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"

import type { RetainedRefundValues } from "@/features/event-overview/hooks/useRetainedRefundForm"

/** The refunded amount with the limit the server named for it. */
export function RefundAmountField({
  control,
  limitMessage,
  onEdit,
}: {
  control: Control<RetainedRefundValues>
  limitMessage: string | null
  onEdit: () => void
}) {
  const { t } = useTranslation(["economics", "eventOverview"])
  const language = currentLanguage()
  const limitId = useId()
  return (
    <FormField
      control={control}
      name="amount"
      render={({ field, fieldState }) => {
        // The limit belongs to the last readable amount, not to a text that is not one.
        const limit = fieldState.error ? null : limitMessage
        return (
          <FormItem>
            <FormLabel data-error={Boolean(fieldState.error ?? limit)}>
              {t("cancellationFee.refundLabel")}
            </FormLabel>
            <div className="relative">
              <FormControl>
                <Input
                  {...field}
                  onChange={(event) => {
                    onEdit()
                    field.onChange(event)
                  }}
                  onBlur={() => {
                    field.onChange(groupAmount(field.value, language))
                    field.onBlur()
                  }}
                  aria-required
                  autoComplete="off"
                  inputMode="numeric"
                  className="h-12 py-0 pr-12"
                  {...(limit ? { "aria-invalid": true, "aria-describedby": limitId } : {})}
                />
              </FormControl>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted-foreground"
              >
                {t("eventOverview:payment.currency")}
              </span>
            </div>
            <FormMessage {...(limit ? { id: limitId, children: limit } : {})} />
          </FormItem>
        )
      }}
    />
  )
}
