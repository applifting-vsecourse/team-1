import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { termDates } from "@/lib/term-label"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import type { WithdrawnTerm } from "@/features/event-overview/api/termWithdrawal"

/** The freed bed is filled by the system, so say who gets it before confirming. */
// Figma: no frame yet, built from the kit's Alert.
export function WithdrawalSubstitutes({
  rows,
  terms,
}: {
  rows: WithdrawnTerm[]
  terms: TermStatusDetail[]
}) {
  const { t } = useTranslation("eventOverview")
  return rows.map(({ termId, substitute }) => {
    const term = terms.find((candidate) => candidate.termId === termId)
    if (!substitute || !term) return null
    return (
      <Alert key={termId}>
        <TriangleAlert aria-hidden />
        <AlertTitle className="line-clamp-none">{t("withdrawal.substituteTitle")}</AlertTitle>
        <AlertDescription>
          {t("withdrawal.substituteDescription", {
            term: termDates(term),
            name: `${substitute.firstName} ${substitute.lastName}`,
          })}
        </AlertDescription>
      </Alert>
    )
  })
}
