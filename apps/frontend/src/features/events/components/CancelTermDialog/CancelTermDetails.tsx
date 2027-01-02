import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import type { EventTerm } from "@/features/events/api/terms"

/** What the cancellation touches, the reason for the applicants and the organizer's agreement. */
export function CancelTermDetails({
  term,
  affected,
  hasPayments,
  reason,
  onReasonChange,
  isAgreed,
  onAgreedChange,
  error,
}: {
  term: EventTerm
  affected: number
  hasPayments: boolean
  reason: string
  onReasonChange: (reason: string) => void
  isAgreed: boolean
  onAgreedChange: (isAgreed: boolean) => void
  error: Error | null
}) {
  const { t } = useTranslation("events")
  return (
    <>
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>{t("terms.cancelDialog.warningTitle")}</AlertTitle>
      </Alert>
      <div className="flex flex-col gap-2 rounded-lg border px-4 py-3">
        <p className="text-2xl font-bold tracking-tight">
          {t("terms.cancelDialog.summary", { count: affected })}
        </p>
        <p>
          {t("terms.cancelDialog.breakdown", {
            confirmed: t("terms.cancelDialog.confirmed", { count: term.confirmedCount }),
            waitlisted: t("terms.cancelDialog.waitlisted", { count: term.waitlistedCount }),
            toEvaluate: t("terms.cancelDialog.toEvaluate", { count: term.toEvaluateCount }),
          })}
        </p>
        {hasPayments ? (
          <p className="text-sm text-muted-foreground">{t("terms.cancelDialog.refunds")}</p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cancel-reason">{t("terms.cancelDialog.reason")}</Label>
        <Textarea
          id="cancel-reason"
          value={reason}
          className="min-h-22"
          onChange={(event) => onReasonChange(event.target.value)}
        />
        <p className="text-xs font-medium text-muted-foreground">
          {t("terms.cancelDialog.reasonHelper")}
        </p>
      </div>
      <div className="flex min-h-control items-center gap-3">
        <Checkbox
          id="cancel-consent"
          className="size-5"
          checked={isAgreed}
          onCheckedChange={(isChecked) => onAgreedChange(isChecked === true)}
        />
        <Label
          htmlFor="cancel-consent"
          className="flex-1 cursor-pointer text-base leading-6 font-normal"
        >
          {t("terms.cancelDialog.consent", { count: affected })}
        </Label>
      </div>
      {error ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}
    </>
  )
}
