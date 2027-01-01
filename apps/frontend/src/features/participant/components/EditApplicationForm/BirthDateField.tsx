import { Controller } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { Label } from "@/components/ui/label"
import { EARLIEST_BIRTH_DATE, latestBirthDate } from "@/lib/participant-schema"

import type { EditFormControl } from "@/features/participant/components/EditApplicationForm/lib/edit-schema"

export function BirthDateField({
  control,
  error,
}: {
  control: EditFormControl
  error: string | undefined
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="edit-birth-date">{t("edit.birthDate")}</Label>
      <Controller
        control={control}
        name="birthDate"
        render={({ field }) => (
          <DateField
            id="edit-birth-date"
            required
            min={EARLIEST_BIRTH_DATE}
            max={latestBirthDate()}
            aria-invalid={error !== undefined}
            aria-describedby={error ? "edit-birth-date-error" : undefined}
            className="h-12"
            {...field}
          />
        )}
      />
      {error ? (
        <p
          id="edit-birth-date-error"
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
