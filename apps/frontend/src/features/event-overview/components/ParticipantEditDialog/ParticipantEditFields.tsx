import { Controller, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { EARLIEST_BIRTH_DATE, latestBirthDate, MAX_NAME_LENGTH } from "@/lib/participant-schema"
import { MAX_PHONE_INPUT_LENGTH } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

import type { ParticipantEditForm } from "@/features/event-overview/components/ParticipantEditDialog/lib/participant-edit"
import { ParticipantEditField } from "@/features/event-overview/components/ParticipantEditDialog/ParticipantEditField"

export function ParticipantEditFields({ form }: { form: ParticipantEditForm }) {
  const { t } = useTranslation("eventOverview")
  const { errors } = form.formState
  const hasAccommodation = useWatch({ control: form.control, name: "individualAccommodation" })
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <ParticipantEditField
          id="edit-first-name"
          label={t("editDetails.firstName")}
          error={errors.firstName?.message}
        >
          <Input
            id="edit-first-name"
            autoComplete="off"
            maxLength={MAX_NAME_LENGTH}
            aria-invalid={errors.firstName !== undefined}
            aria-describedby={errors.firstName ? "edit-first-name-error" : undefined}
            className="h-12"
            {...form.register("firstName")}
          />
        </ParticipantEditField>
        <ParticipantEditField
          id="edit-last-name"
          label={t("editDetails.lastName")}
          error={errors.lastName?.message}
        >
          <Input
            id="edit-last-name"
            autoComplete="off"
            maxLength={MAX_NAME_LENGTH}
            aria-invalid={errors.lastName !== undefined}
            aria-describedby={errors.lastName ? "edit-last-name-error" : undefined}
            className="h-12"
            {...form.register("lastName")}
          />
        </ParticipantEditField>
        <ParticipantEditField
          id="edit-birth-date"
          label={t("editDetails.birthDate")}
          error={errors.birthDate?.message}
        >
          <Controller
            control={form.control}
            name="birthDate"
            render={({ field }) => (
              <DateField
                id="edit-birth-date"
                min={EARLIEST_BIRTH_DATE}
                max={latestBirthDate()}
                aria-invalid={errors.birthDate !== undefined}
                aria-describedby={errors.birthDate ? "edit-birth-date-error" : undefined}
                className="h-12"
                {...field}
              />
            )}
          />
        </ParticipantEditField>
        <ParticipantEditField
          id="edit-pronouns"
          label={t("participant.pronouns")}
        >
          <Input
            id="edit-pronouns"
            maxLength={MAX_PRONOUNS_LENGTH}
            {...form.register("pronouns")}
          />
        </ParticipantEditField>
        <ParticipantEditField
          id="edit-phone"
          label={t("editDetails.phone")}
          error={errors.phone?.message}
        >
          <Input
            id="edit-phone"
            type="tel"
            maxLength={MAX_PHONE_INPUT_LENGTH}
            aria-invalid={errors.phone !== undefined}
            aria-describedby={errors.phone ? "edit-phone-error" : undefined}
            className="h-12"
            {...form.register("phone")}
          />
        </ParticipantEditField>
      </div>
      <div className="flex flex-col gap-3 border-t pt-5">
        <div className="flex min-h-6 items-center gap-3">
          <Controller
            control={form.control}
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
            className="cursor-pointer font-normal"
          >
            {t("editDetails.individualAccommodation")}
          </Label>
        </div>
        {hasAccommodation ? (
          <ParticipantEditField
            id="edit-accommodation-note"
            label={t("editDetails.note")}
            error={errors.accommodationRequest?.message}
          >
            <Textarea
              id="edit-accommodation-note"
              aria-invalid={errors.accommodationRequest !== undefined}
              aria-describedby={
                errors.accommodationRequest ? "edit-accommodation-note-error" : undefined
              }
              className="min-h-32"
              {...form.register("accommodationRequest")}
            />
          </ParticipantEditField>
        ) : null}
      </div>
    </>
  )
}
