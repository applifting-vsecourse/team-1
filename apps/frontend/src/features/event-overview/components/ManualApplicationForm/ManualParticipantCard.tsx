import { Controller, type FieldErrors, type UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { EARLIEST_BIRTH_DATE, latestBirthDate, MAX_NAME_LENGTH } from "@/lib/participant-schema"
import { MAX_PHONE_INPUT_LENGTH } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

import { ManualAccommodationFields } from "@/features/event-overview/components/ManualApplicationForm/ManualAccommodationFields"
import { ManualFieldError } from "@/features/event-overview/components/ManualApplicationForm/ManualFieldError"
import {
  manualFieldA11y,
  type ManualApplicationDraft,
  type ManualApplicationFormApi,
} from "@/features/event-overview/lib/manual-application"

export function ManualParticipantCard({
  form,
  errors,
  inputs,
}: {
  form: ManualApplicationFormApi
  errors: FieldErrors<ManualApplicationDraft>
  inputs: Record<"firstName" | "lastName" | "pronouns" | "phone", UseFormRegisterReturn>
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Card className="gap-4 p-4 md:p-6">
      <h3 className="text-2xl font-bold tracking-tight">{t("manual.participant")}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-first-name">{t("manual.firstName")}</Label>
          <Input
            id="manual-first-name"
            maxLength={MAX_NAME_LENGTH}
            {...manualFieldA11y(errors, "firstName")}
            {...inputs.firstName}
          />
          <ManualFieldError
            id="manual-first-name-error"
            message={errors.firstName?.message}
          />
        </div>
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-last-name">{t("manual.lastName")}</Label>
          <Input
            id="manual-last-name"
            maxLength={MAX_NAME_LENGTH}
            {...manualFieldA11y(errors, "lastName")}
            {...inputs.lastName}
          />
          <ManualFieldError
            id="manual-last-name-error"
            message={errors.lastName?.message}
          />
        </div>
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-pronouns">{t("participant.pronouns")}</Label>
          <Input
            id="manual-pronouns"
            maxLength={MAX_PRONOUNS_LENGTH}
            {...inputs.pronouns}
          />
        </div>
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-birth-date">{t("manual.birthDate")}</Label>
          <Controller
            control={form.control}
            name="birthDate"
            render={({ field }) => (
              <DateField
                id="manual-birth-date"
                min={EARLIEST_BIRTH_DATE}
                max={latestBirthDate()}
                {...manualFieldA11y(errors, "birthDate")}
                {...field}
              />
            )}
          />
          <ManualFieldError
            id="manual-birth-date-error"
            message={errors.birthDate?.message}
          />
        </div>
        <div
          data-slot="form-item"
          className="space-y-2"
        >
          <Label htmlFor="manual-gender">{t("manual.gender")}</Label>
          <Controller
            control={form.control}
            name="gender"
            render={({ field }) => (
              <Select
                value={field.value ?? ""}
                onValueChange={field.onChange}
              >
                <SelectTrigger
                  id="manual-gender"
                  ref={field.ref}
                  className="w-full"
                  onBlur={field.onBlur}
                  {...manualFieldA11y(errors, "gender")}
                >
                  <SelectValue placeholder={t("manual.chooseGender")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FEMALE">{t("manual.genderFemale")}</SelectItem>
                  <SelectItem value="MALE">{t("manual.genderMale")}</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          <ManualFieldError
            id="manual-gender-error"
            message={errors.gender?.message}
          />
        </div>
      </div>
      <ManualAccommodationFields
        form={form}
        errors={errors}
      />
      <div
        data-slot="form-item"
        className="space-y-2 sm:max-w-80"
      >
        <Label htmlFor="manual-phone">{t("manual.phone")}</Label>
        <Input
          id="manual-phone"
          type="tel"
          maxLength={MAX_PHONE_INPUT_LENGTH}
          {...manualFieldA11y(errors, "phone")}
          {...inputs.phone}
        />
        <ManualFieldError
          id="manual-phone-error"
          message={errors.phone?.message}
        />
      </div>
    </Card>
  )
}
