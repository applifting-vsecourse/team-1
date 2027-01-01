import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import type { AddedTerm } from "@/features/event-overview/api/termChange"

/** The added term is full: what adding does to its beds and the consent to exceed them. */
export function TermAddCapacity({
  added,
  errorText,
  isConfirmed,
  isPending,
  onConfirm,
}: {
  added: AddedTerm
  /** The consent is missing. */
  errorText: string | null
  isConfirmed: boolean
  isPending: boolean
  onConfirm: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("eventOverview")
  const capacityId = useId()
  const capacityErrorId = useId()
  return (
    <>
      <Alert
        variant="warning"
        className="px-4 py-3"
      >
        <AlertTitle className="font-semibold">{t("termStatus.overCapacityTitle")}</AlertTitle>
        <AlertDescription className="text-foreground">
          {t("termChange.full.occupancy", {
            occupied: added.genderCapacity - added.genderFree,
            capacity: added.genderCapacity,
            next: added.genderCapacity - added.genderFree + 1,
          })}
        </AlertDescription>
      </Alert>
      <div className="flex items-center gap-3 py-2">
        <Checkbox
          id={capacityId}
          checked={isConfirmed}
          disabled={isPending}
          aria-invalid={errorText !== null || undefined}
          aria-describedby={errorText ? capacityErrorId : undefined}
          onCheckedChange={(checked) => onConfirm(checked === true)}
        />
        <Label
          htmlFor={capacityId}
          className="text-base font-normal"
        >
          {t("termStatus.capacityConsent")}
        </Label>
      </div>
      {errorText ? (
        <p
          id={capacityErrorId}
          role="alert"
          className="text-sm text-field-error"
        >
          {errorText}
        </p>
      ) : null}
    </>
  )
}
