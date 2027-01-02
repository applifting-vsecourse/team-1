import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import type { NewEventFormValues } from "@/features/events/components/NewEventForm/hooks/useNewEventForm"

export function NewEventDetails() {
  const { t } = useTranslation("events")
  const { control } = useFormContext<NewEventFormValues>()
  return (
    <>
      <FormField
        control={control}
        name="location"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("new.form.location")}</FormLabel>
            <FormControl>
              <Input
                autoComplete="off"
                {...field}
              />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("new.form.description")}</FormLabel>
            <FormControl>
              <Textarea
                className="min-h-20 sm:min-h-32"
                {...field}
              />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  )
}
