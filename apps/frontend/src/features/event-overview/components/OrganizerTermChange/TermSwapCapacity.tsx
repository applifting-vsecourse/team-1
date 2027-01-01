import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import type { AddedTerm, TermChangePreview } from "@/features/event-overview/api/termChange"

/** The new term is full: what the change does to its beds and the consent to exceed them. */
export function TermSwapCapacity({
  added,
  gender,
  isConfirmed,
  isConfirmationMissing,
  isPending,
  onConfirm,
}: {
  added: AddedTerm
  gender: TermChangePreview["gender"]
  isConfirmed: boolean
  isConfirmationMissing: boolean
  isPending: boolean
  onConfirm: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("eventOverview")
  const capacityId = useId()
  const capacityErrorId = useId()
  return (
    <>
      <Alert variant="warning">
        <AlertTitle>{t("termChange.full.alertTitle")}</AlertTitle>
        <AlertDescription className="text-foreground">
          {t(`termChange.full.genderOccupancy.${gender}`, {
            occupied: added.genderCapacity - added.genderFree,
            capacity: added.genderCapacity,
            next: added.genderCapacity - added.genderFree + 1,
          })}
        </AlertDescription>
      </Alert>
      <div className="flex items-center gap-3">
        <Checkbox
          id={capacityId}
          checked={isConfirmed}
          disabled={isPending}
          aria-invalid={isConfirmationMissing || undefined}
          aria-describedby={isConfirmationMissing ? capacityErrorId : undefined}
          onCheckedChange={(checked) => onConfirm(checked === true)}
        />
        <Label
          htmlFor={capacityId}
          className="text-base font-normal"
        >
          {t("termChange.full.confirm")}
        </Label>
      </div>
      {isConfirmationMissing ? (
        <p
          id={capacityErrorId}
          role="alert"
          className="text-sm text-field-error"
        >
          {t("termChange.full.capacityError")}
        </p>
      ) : null}
    </>
  )
}
