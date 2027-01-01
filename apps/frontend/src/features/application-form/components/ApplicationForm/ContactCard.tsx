import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { ConsentText } from "@/features/application-form/components/ApplicationForm/ConsentText"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

/** The contact e-mail and the consent, shared by all participants. */
export function ContactCard() {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  return (
    <Card className="gap-4 p-4">
      <h2 className="text-2xl font-semibold">{t("form.contactHeading")}</h2>
      <FormField
        control={control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("form.email")}</FormLabel>
            <FormControl>
              <Input
                type="email"
                autoComplete="email"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="consent"
        render={({ field }) => (
          <FormItem>
            <div className="flex min-h-control items-center gap-4">
              <FormControl>
                <Checkbox
                  className="size-5"
                  checked={field.value}
                  onCheckedChange={(isChecked) => field.onChange(isChecked === true)}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormLabel className="flex-1 cursor-pointer self-stretch text-base leading-6 font-normal">
                <ConsentText />
              </FormLabel>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </Card>
  )
}
