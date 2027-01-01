import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatCzk } from "@/lib/money"

import type { TermStatus, TermStatusDetail } from "@/features/event-overview/api/termStatus"

/** What the chosen status does to the term. */
export function TermStatusImpact({ term, to }: { term: TermStatusDetail; to: TermStatus }) {
  const { t } = useTranslation("eventOverview")
  return (
    <Alert variant={to === "CANCELLED" ? "destructive" : "default"}>
      <AlertTitle className="line-clamp-none">{t(`termStatus.impact.${to}`)}</AlertTitle>
      <AlertDescription>
        {to === "CONFIRMED"
          ? t("termStatus.confirmImpact", {
              occupied: term.confirmationOccupied,
              capacity: term.confirmationCapacity,
              next: term.confirmationNextOccupied,
              price: formatCzk(term.confirmationDueCzk),
            })
          : t(to === "CANCELLED" ? "termStatus.cancelImpact" : "termStatus.waitlistImpact")}
      </AlertDescription>
    </Alert>
  )
}
