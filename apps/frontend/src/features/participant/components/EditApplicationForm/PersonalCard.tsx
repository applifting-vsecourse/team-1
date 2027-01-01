import type { UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_NAME_LENGTH } from "@/lib/participant-schema"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

import { BirthDateField } from "@/features/participant/components/EditApplicationForm/BirthDateField"
import type { EditFormControl } from "@/features/participant/components/EditApplicationForm/lib/edit-schema"

type FieldName = "firstName" | "lastName" | "birthDate" | "pronouns"

export function PersonalCard({
  isShown,
  registrations,
  control,
  birthDateError,
}: {
  isShown: Record<FieldName, boolean>
  registrations: Partial<Record<Exclude<FieldName, "birthDate">, UseFormRegisterReturn>>
  control: EditFormControl
  birthDateError: string | undefined
}) {
  const { t } = useTranslation("participant")
  return (
    <Card className="gap-5 p-4 md:p-5">
      <h2 className="text-2xl font-bold tracking-tight">{t("edit.participant")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {isShown.firstName ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-first-name">{t("edit.firstName")}</Label>
            <Input
              id="edit-first-name"
              required
              maxLength={MAX_NAME_LENGTH}
              className="h-12"
              {...registrations.firstName}
            />
          </div>
        ) : null}
        {isShown.lastName ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-last-name">{t("edit.lastName")}</Label>
            <Input
              id="edit-last-name"
              required
              maxLength={MAX_NAME_LENGTH}
              className="h-12"
              {...registrations.lastName}
            />
          </div>
        ) : null}
      </div>
      {isShown.birthDate ? (
        <BirthDateField
          control={control}
          error={birthDateError}
        />
      ) : null}
      {isShown.pronouns ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="edit-pronouns">{t("edit.pronouns")}</Label>
          <Input
            id="edit-pronouns"
            maxLength={MAX_PRONOUNS_LENGTH}
            className="h-12"
            {...registrations.pronouns}
          />
        </div>
      ) : null}
    </Card>
  )
}
