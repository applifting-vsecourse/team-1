import { Controller, useWatch, type FieldErrors } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { ManualFieldError } from "@/features/event-overview/components/ManualApplicationForm/ManualFieldError"
import {
  manualFieldA11y,
  type ManualApplicationDraft,
  type ManualApplicationFormApi,
} from "@/features/event-overview/lib/manual-application"

export function ManualAccommodationFields({
  form,
  errors,
}: {
  form: ManualApplicationFormApi
  errors: FieldErrors<ManualApplicationDraft>
}) {
  const { t } = useTranslation("eventOverview")
  const hasAccommodation = useWatch({ control: form.control, name: "individualAccommodation" })
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <Controller
          control={form.control}
          name="individualAccommodation"
          render={({ field }) => (
            <Checkbox
              id="manual-individual-accommodation"
              ref={field.ref}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              onBlur={field.onBlur}
            />
          )}
        />
        <Label htmlFor="manual-individual-accommodation">
          {t("manual.individualAccommodation")}
        </Label>
      </div>
      {hasAccommodation ? (
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-accommodation-note">{t("manual.accommodationNote")}</Label>
          <Textarea
            id="manual-accommodation-note"
            className="min-h-32"
            {...manualFieldA11y(errors, "accommodationRequest")}
            {...form.register("accommodationRequest")}
          />
          <ManualFieldError
            id="manual-accommodation-request-error"
            message={errors.accommodationRequest?.message}
          />
        </div>
      ) : null}
    </div>
  )
}
