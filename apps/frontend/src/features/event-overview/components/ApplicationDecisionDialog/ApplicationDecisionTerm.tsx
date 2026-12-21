import { useId } from "react"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { formatDateRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { DecisionTerm } from "@/features/event-overview/components/ApplicationDecisionDialog/lib/application-decision"

export function ApplicationDecisionTerm({
  term,
  hasPayments,
  isConfirm,
  isChoice,
  isChecked,
  isConsentNeeded,
  isApproved,
  isPending,
  onToggle,
  onConsentChange,
}: {
  term: DecisionTerm
  hasPayments: boolean
  isConfirm: boolean
  isChoice: boolean
  isChecked: boolean
  isConsentNeeded: boolean
  isApproved: boolean
  isPending: boolean
  onToggle: (isChecked: boolean) => void
  onConsentChange: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("eventOverview")
  const field = useId()
  const statusText = t(
    term.status === "TO_EVALUATE" ? "applications.toEvaluate" : "applicationDecision.freeWaitlist",
  )
  const dates = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  const caption = [
    term.name,
    isConfirm || isChoice || !term.name ? dates : null,
    isChoice || !isConfirm ? statusText : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const occupancy = {
    occupied: term.confirmationOccupied,
    capacity: term.confirmationCapacity,
    next: term.confirmationNextOccupied,
  }
  return (
    <div className="space-y-3">
      {isChoice ? (
        <div className="flex items-center gap-3">
          <Checkbox
            id={field}
            checked={isChecked}
            disabled={isPending}
            onCheckedChange={(value) => onToggle(value === true)}
          />
          <Label
            htmlFor={field}
            className="font-normal"
          >
            {caption}
          </Label>
        </div>
      ) : (
        <p className={isConfirm ? "text-sm" : "text-sm text-muted-foreground"}>{caption}</p>
      )}
      {isConfirm && isChecked && (
        <div className={isChoice ? "space-y-3 pl-8" : "space-y-3"}>
          <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {!isConsentNeeded && <span>{t("applicationDecision.occupancy", occupancy)}</span>}
            {hasPayments && (
              <span>
                {t("applicationDecision.amountDue", {
                  amount: formatCzk(term.confirmationDueCzk),
                })}
              </span>
            )}
          </p>
          {isConsentNeeded && (
            <>
              <Alert
                variant="destructive"
                className="border-transparent bg-destructive/10"
              >
                <CircleX aria-hidden="true" />
                <AlertTitle>{t("termStatus.overCapacityTitle")}</AlertTitle>
                <AlertDescription>
                  {t("termStatus.overCapacityDescription", occupancy)}
                </AlertDescription>
              </Alert>
              <div className="flex items-center gap-3">
                <Checkbox
                  id={`${field}-approval`}
                  checked={isApproved}
                  disabled={isPending}
                  onCheckedChange={(value) => onConsentChange(value === true)}
                />
                <Label
                  htmlFor={`${field}-approval`}
                  className="font-normal"
                >
                  {t("applicationDecision.approveCapacity")}
                </Label>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
