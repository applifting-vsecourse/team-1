import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"
import { termDatesLine } from "@/lib/term-label"

import type { MyApplication } from "@/features/participant/api/applications"

/** Staging and demo only: the payments the participant simulated, so a test can see what it did. */
export function SimulatedPaymentsLog({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  if (application.simulatedPayments.length === 0) return null
  return (
    <Card className="gap-2 p-4">
      <h2 className="font-semibold">{t("payment.simulation.logTitle")}</h2>
      <p className="text-sm text-muted-foreground">{t("payment.simulation.logDescription")}</p>
      <ul>
        {application.simulatedPayments.map((payment) => {
          const term = application.terms.find(({ termId }) => termId === payment.termId)
          return (
            <li key={payment.createdAt + payment.termId}>
              {t("payment.simulation.logLine", {
                amount: formatCzk(payment.amountCzk),
                term: term ? termDatesLine(term) : "",
              })}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
