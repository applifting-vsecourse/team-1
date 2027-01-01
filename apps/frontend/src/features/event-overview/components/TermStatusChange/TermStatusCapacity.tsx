import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

/** Confirming exceeds the capacity: what it does to the beds and the consent to it. */
export function TermStatusCapacity({
  term,
  isConfirmed,
  isPending,
  onConfirm,
}: {
  term: TermStatusDetail
  isConfirmed: boolean
  isPending: boolean
  onConfirm: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <>
      <Alert variant="destructive">
        <AlertTriangle aria-hidden />
        <AlertTitle className="line-clamp-none">{t("termStatus.overCapacityTitle")}</AlertTitle>
        <AlertDescription>
          {t("termStatus.overCapacityDescription", {
            occupied: term.confirmationOccupied,
            capacity: term.confirmationCapacity,
            next: term.confirmationNextOccupied,
          })}
        </AlertDescription>
      </Alert>
      <div className="flex items-start gap-3">
        <Checkbox
          id="over-capacity"
          className="size-6"
          checked={isConfirmed}
          disabled={isPending}
          onCheckedChange={(checked) => onConfirm(checked === true)}
        />
        <Label
          htmlFor="over-capacity"
          className="leading-6"
        >
          {t("termStatus.capacityConsent")}
        </Label>
      </div>
    </>
  )
}
