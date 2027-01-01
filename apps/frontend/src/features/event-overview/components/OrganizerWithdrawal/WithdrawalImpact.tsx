import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { termTitle } from "@/lib/term-label"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import type { WithdrawnTerm } from "@/features/event-overview/api/termWithdrawal"
import { ImpactFigure } from "@/features/event-overview/components/ImpactFigure"

/** What is paid, owed and overpaid in each withdrawn term. */
export function WithdrawalImpact({
  title,
  rows,
  terms,
  hasPayments,
}: {
  title: string
  rows: WithdrawnTerm[]
  terms: TermStatusDetail[]
  hasPayments: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      {rows.map((row) => {
        const term = terms.find((candidate) => candidate.termId === row.termId)
        if (!term) return null
        return (
          <div
            key={row.termId}
            className="flex flex-col gap-3 border-t pt-4"
          >
            <p className="font-medium">{termTitle(term)}</p>
            {row.status !== "CONFIRMED" && <p>{t(`termStatus.state.${row.status}`)}</p>}
            {hasPayments ? (
              <dl className="flex flex-col gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
                <ImpactFigure
                  label={t("withdrawal.paid")}
                  className="flex-row items-baseline justify-between gap-3 sm:flex-col sm:items-stretch sm:justify-start sm:gap-1"
                >
                  <MoneyAmount amountCzk={row.paidCzk} />
                </ImpactFigure>
                <ImpactFigure
                  label={t("withdrawal.debt")}
                  className="flex-row items-baseline justify-between gap-3 sm:flex-col sm:items-stretch sm:justify-start sm:gap-1"
                >
                  <MoneyAmount amountCzk={row.debtCzk} />
                </ImpactFigure>
                <ImpactFigure
                  label={t("withdrawal.overpaymentLabel")}
                  className="flex-row items-baseline justify-between gap-3 sm:flex-col sm:items-stretch sm:justify-start sm:gap-1"
                >
                  <MoneyAmount amountCzk={row.overpaymentCzk} />
                </ImpactFigure>
              </dl>
            ) : null}
          </div>
        )
      })}
    </section>
  )
}
