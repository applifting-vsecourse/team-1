import { Controller, type UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import { AccommodationNote } from "@/features/participant/components/EditApplicationForm/AccommodationNote"
import type { EditFormControl } from "@/features/participant/components/EditApplicationForm/lib/edit-schema"

export function AccommodationCard({
  control,
  hasAccommodation,
  noteRegistration,
  noteError,
  noteLength,
}: {
  control: EditFormControl
  hasAccommodation: boolean
  noteRegistration: UseFormRegisterReturn | undefined
  noteError: string | undefined
  noteLength: number
}) {
  const { t } = useTranslation("participant")
  return (
    <Card className="gap-4 p-4">
      <h2 className="text-2xl font-bold tracking-tight">{t("edit.accommodationHeading")}</h2>
      <div className="flex min-h-control items-center gap-3">
        <Controller
          control={control}
          name="individualAccommodation"
          render={({ field }) => (
            <Checkbox
              id="edit-individual-accommodation"
              className="size-5"
              ref={field.ref}
              checked={field.value}
              onCheckedChange={(isChecked) => field.onChange(isChecked === true)}
              onBlur={field.onBlur}
            />
          )}
        />
        <Label
          htmlFor="edit-individual-accommodation"
          className="flex-1 cursor-pointer self-stretch leading-5 font-normal"
        >
          {t("edit.individualAccommodation")}
        </Label>
      </div>
      {hasAccommodation ? (
        <AccommodationNote
          registration={noteRegistration}
          error={noteError}
          length={noteLength}
        />
      ) : null}
      {/* The hint sits under the last control — the checkbox, or the note when ticked. */}
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{t("edit.individualAccommodationHint")}</p>
        <p className="text-sm text-muted-foreground">{t("edit.individualAccommodationFriends")}</p>
      </div>
    </Card>
  )
}
