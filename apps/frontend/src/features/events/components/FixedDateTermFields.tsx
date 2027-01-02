import { useId } from "react"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { todayIsoInAppZone } from "@/lib/date-input"

import { TermPeriodField } from "@/features/events/components/TermPeriodField"
import { hasTermBegun, latestPaymentDate } from "@/features/events/lib/payment-date"

import type { TermFormValues } from "./TermFormDialog/hooks/useTermForm"

export function FixedDateTermFields({
  form,
  startsOn,
  endsOn,
  isEditing = false,
  isPending,
}: {
  form: UseFormReturn<TermFormValues>
  startsOn: string
  endsOn: string
  isEditing?: boolean
  isPending: boolean
}) {
  const { t } = useTranslation("events")
  const id = useId()
  const { errors, isSubmitted } = form.formState
  return (
    <>
      <TermPeriodField
        id={id}
        label={t("terms.form.rangeLabel")}
        period={{ startsOn, endsOn }}
        onChange={(period) => {
          form.setValue("startsOn", period.startsOn, { shouldDirty: true })
          form.setValue("endsOn", period.endsOn, { shouldDirty: true })
          if (isSubmitted) void form.trigger(["startsOn", "endsOn"])
        }}
        isPending={isPending}
        error={errors.startsOn?.message ?? errors.endsOn?.message}
      />
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("terms.form.name")}</FormLabel>
            <FormControl>
              <Input
                placeholder={t("paymentPeriod.termNamePlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="priceCzk"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("terms.form.price")}</FormLabel>
            <div className="relative">
              <FormControl>
                <Input
                  inputMode="numeric"
                  className="pr-16"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground"
              >
                {t("terms.form.currencyCode")}
              </span>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      {isEditing || hasTermBegun(startsOn) ? null : (
        <FormField
          control={form.control}
          name="paymentDueOn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("paymentPeriod.date")}</FormLabel>
              <FormControl>
                <DateField
                  {...field}
                  disabled={isPending}
                  required
                  min={todayIsoInAppZone()}
                  unavailablePeriod={{ startsOn, endsOn }}
                  openOn={startsOn}
                  max={latestPaymentDate(startsOn)}
                  placeholder={t("paymentPeriod.selectDate")}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  )
}
