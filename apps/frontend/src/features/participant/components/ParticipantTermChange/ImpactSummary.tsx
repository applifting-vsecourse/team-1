import { useTranslation } from "react-i18next"

import { DetailItem } from "@/components/molecules/DetailItem"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type {
  MyApplication,
  ParticipantChangeOptions,
} from "@/features/participant/api/applications"
import {
  termImpact,
  type ChangeMode,
} from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

type Term = ParticipantChangeOptions["terms"][number]

/** Affected terms and their payment impact when payments are enabled. */
export function ImpactSummary({
  mode,
  isImmediate,
  hasPayments,
  applicationTerms,
  removed,
  target,
}: {
  mode: ChangeMode
  isImmediate: boolean
  hasPayments: boolean
  applicationTerms: MyApplication["terms"]
  removed: Term[]
  target: Term | undefined
}) {
  const { t } = useTranslation("participant")

  /** What happens to the payment of a term that leaves the application, in one sentence. */
  const removedValue = (term: Term) => {
    const status = applicationTerms.find((item) => item.termId === term.id)?.status ?? "CONFIRMED"
    const impact = termImpact(mode, { ...term, status })
    return impact.params
      ? t(impact.key, {
          paid: formatCzk(impact.params.paid),
          total: formatCzk(impact.params.total),
        })
      : t(impact.key)
  }

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 className="text-lg font-bold tracking-tight">
        {t(
          mode === "change"
            ? "change.impact"
            : isImmediate
              ? "change.cancelImpact"
              : "change.cancelImpactAfterApproval",
        )}
      </h3>
      {removed.map((term) =>
        hasPayments ? (
          <DetailItem
            key={term.id}
            label={mode === "change" ? t("change.sourceTerm") : termLine(term)}
          >
            {removedValue(term)}
          </DetailItem>
        ) : (
          <p
            key={term.id}
            className="wrap-anywhere"
          >
            {termLine(term)}
          </p>
        ),
      )}
      {mode === "change" && target ? (
        <DetailItem label={t("change.targetTerm")}>
          {target.owedAfterChangeCzk > 0
            ? t("change.state.newTerm", { owed: formatCzk(target.owedAfterChangeCzk) })
            : t("change.state.newTermFree")}
        </DetailItem>
      ) : null}
    </section>
  )
}
