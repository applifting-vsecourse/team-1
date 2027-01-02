import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { EARLIEST_BIRTH_DATE, latestBirthDate, MAX_NAME_LENGTH } from "@/lib/participant-schema"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

import { GenderField } from "@/features/application-form/components/ParticipantFields/GenderField"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

/** Name, date of birth, gender and pronouns of one participant. */
export function PersonalFields({ index }: { index: number }) {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  return (
    <>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          control={control}
          name={`participants.${index}.firstName`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("form.firstName")}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  maxLength={MAX_NAME_LENGTH}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`participants.${index}.lastName`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("form.lastName")}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  maxLength={MAX_NAME_LENGTH}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`participants.${index}.birthDate`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-foreground sm:max-md:min-h-control">
                {t("form.birthDate")}
              </FormLabel>
              <FormControl>
                <DateField
                  min={EARLIEST_BIRTH_DATE}
                  max={latestBirthDate()}
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-xs leading-4.5 font-medium" />
            </FormItem>
          )}
        />
        <GenderField index={index} />
      </div>

      <FormField
        control={control}
        name={`participants.${index}.pronouns`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("form.pronouns")}</FormLabel>
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ""}
                maxLength={MAX_PRONOUNS_LENGTH}
                placeholder={t("form.pronounsPlaceholder")}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
