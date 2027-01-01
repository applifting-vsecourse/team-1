import { Controller, type FieldErrors, type UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { ManualFieldError } from "@/features/event-overview/components/ManualApplicationForm/ManualFieldError"
import {
  manualFieldA11y,
  type ManualApplicationDraft,
  type ManualApplicationFormApi,
} from "@/features/event-overview/lib/manual-application"

export function ManualApplicantCard({
  form,
  errors,
  emailInput,
}: {
  form: ManualApplicationFormApi
  errors: FieldErrors<ManualApplicationDraft>
  emailInput: UseFormRegisterReturn
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Card className="gap-4 p-4 md:p-6">
      <h3 className="text-2xl font-bold tracking-tight">{t("manual.applicant")}</h3>
      <div
        data-slot="form-item"
        className="space-y-2 sm:max-w-120"
      >
        <Label htmlFor="manual-email">{t("manual.email")}</Label>
        <Input
          id="manual-email"
          type="email"
          {...manualFieldA11y(errors, "email")}
          {...emailInput}
        />
        <ManualFieldError
          id="manual-email-error"
          message={errors.email?.message}
        />
      </div>
      <div
        data-slot="form-item"
        className="space-y-2"
      >
        <div className="flex items-center gap-3">
          <Controller
            control={form.control}
            name="consent"
            render={({ field }) => (
              <Checkbox
                id="manual-consent"
                ref={field.ref}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
                {...manualFieldA11y(errors, "consent")}
              />
            )}
          />
          <Label htmlFor="manual-consent">{t("manual.consent")}</Label>
        </div>
        <ManualFieldError
          id="manual-consent-error"
          message={errors.consent?.message}
        />
      </div>
    </Card>
  )
}
