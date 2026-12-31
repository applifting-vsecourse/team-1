import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { TermRangeCalendar } from "@/features/events/components/TermRangeCalendar"

import type { TermFormValues } from "./TermFormDialog/hooks/useTermForm"

export function TermDateAndPriceFields({
  form,
  startsOn,
  endsOn,
  isPending,
}: {
  form: UseFormReturn<TermFormValues>
  startsOn: string
  endsOn: string
  isPending: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,408px)]">
      <div className="flex min-w-0 flex-col gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-foreground">
                {t("terms.form.name")}
              </FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  placeholder={t("terms.form.namePlaceholder")}
                  {...field}
                />
              </FormControl>
              <FormDescription>{t("terms.form.nameHint")}</FormDescription>
            </FormItem>
          )}
        />
        <div className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="startsOn"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="data-[error=true]:text-foreground">
                  {t("terms.form.startsOn")}
                </FormLabel>
                <FormControl>
                  <DateField
                    {...field}
                    disabled={isPending}
                  />
                </FormControl>
                <FormMessage className="text-xs leading-4.5 font-medium" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endsOn"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="data-[error=true]:text-foreground">
                  {t("terms.form.endsOn")}
                </FormLabel>
                <FormControl>
                  <DateField
                    {...field}
                    disabled={isPending}
                  />
                </FormControl>
                <FormMessage className="text-xs leading-4.5 font-medium" />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="priceCzk"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-foreground">
                {t("terms.form.price")}
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  {...field}
                />
              </FormControl>
              {form.formState.errors.priceCzk ? (
                <FormMessage className="text-xs leading-4.5 font-medium" />
              ) : (
                <FormDescription className="text-xs leading-4.5 font-medium">
                  {t("terms.form.priceHelper")}
                </FormDescription>
              )}
            </FormItem>
          )}
        />
      </div>
      <TermRangeCalendar
        isDisabled={isPending}
        startsOn={startsOn}
        endsOn={endsOn}
        onChange={(start, end) => {
          form.setValue("startsOn", start, { shouldDirty: true })
          form.setValue("endsOn", end, { shouldDirty: true })
          if (form.formState.isSubmitted) void form.trigger(["startsOn", "endsOn"])
        }}
      />
    </div>
  )
}
