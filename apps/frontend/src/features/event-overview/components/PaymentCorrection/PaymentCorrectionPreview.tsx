import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatDateInAppZone, formatDateRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termDates } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { CorrectionPreview, PaymentTerm } from "@/features/event-overview/api/payments"

type PreviewedCorrection = { amount: number; termId?: string; result: CorrectionPreview }

export function PaymentCorrectionPreview({
  amount,
  termId,
  result,
  terms,
  originalAmount,
  originalTerm,
  isUnchanged,
  isLoading,
}: {
  amount: number
  termId?: string
  result?: CorrectionPreview
  terms: PaymentTerm[]
  originalAmount: number
  originalTerm?: PaymentTerm | null
  isUnchanged: boolean
  isLoading: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const [lastPreview, setLastPreview] = useState<PreviewedCorrection | null>(null)
  // Lay out the last displayed draft with its original values while the next draft is pending.
  if (
    !isUnchanged &&
    result &&
    (lastPreview?.result !== result ||
      lastPreview?.amount !== amount ||
      lastPreview?.termId !== termId)
  ) {
    setLastPreview({ amount, termId, result })
  }

  const isRefund = originalAmount < 0
  const isSameTerm = originalTerm?.termId === lastPreview?.termId
  const targetTerm = terms.find((term) => term.termId === lastPreview?.termId)
  const originalPreview = lastPreview?.result.terms.find(
    (term) => term.termId === originalTerm?.termId,
  )
  const targetPreview = lastPreview?.result.terms.find((term) => term.termId === targetTerm?.termId)
  const termOwedAfter = originalPreview?.owedCzk ?? null
  const previewOwed =
    isSameTerm && originalPreview
      ? originalPreview.owedCzk
      : (lastPreview?.result.amountOwedCzk ?? 0)
  const balanceChange = originalPreview?.changeCzk ?? 0

  const affectedTerms =
    lastPreview?.result.terms.filter(
      (item) =>
        (item.allocatedCzk !== 0 && item.allocatedCzk !== undefined) || item.changeCzk !== 0,
    ) ?? []
  const shouldShowAllocation = lastPreview?.termId === undefined && affectedTerms.length > 1

  return (
    <div aria-live="polite">
      <span className="text-sm text-muted-foreground">{t("payment.correctionAfter")}</span>
      <div className="mt-2 grid min-h-6">
        {isUnchanged && (
          <p className="col-start-1 row-start-1">{t("payment.correctionUnchanged")}</p>
        )}
        {isLoading && (
          <p className="col-start-1 row-start-1 flex min-h-6 items-center gap-2 self-start text-sm text-muted-foreground">
            <Loader2
              aria-hidden="true"
              className="size-4 motion-safe:animate-spin"
            />
            {t("payment.correctionPreviewLoading")}
          </p>
        )}
        {lastPreview && (
          <div className={cn("col-start-1 row-start-1", (isUnchanged || !result) && "invisible")}>
            <p>
              {t(
                originalTerm && targetTerm && !isSameTerm
                  ? "payment.correctionPreviewMove"
                  : isSameTerm && termOwedAfter !== null && termOwedAfter > 0 && balanceChange !== 0
                    ? isRefund
                      ? "payment.correctionPreviewDebtRefund"
                      : "payment.correctionPreviewDebtPayment"
                    : isSameTerm && termOwedAfter !== null
                      ? isRefund
                        ? "payment.correctionPreviewRefund"
                        : "payment.correctionPreviewTerm"
                      : "payment.correctionPreview",
                {
                  old: formatCzk(Math.abs(originalAmount)),
                  amount: formatCzk(lastPreview.amount),
                  balanceLabel: t(previewOwed < 0 ? "payment.overpaid" : "payment.remainingToPay"),
                  owed: formatCzk(Math.abs(previewOwed)),
                  originalDirection: t(
                    (originalPreview?.changeCzk ?? 0) < 0
                      ? "payment.correctionDecreases"
                      : "payment.correctionIncreases",
                  ),
                  targetDirection: t(
                    (targetPreview?.changeCzk ?? 0) > 0
                      ? "payment.correctionIncreases"
                      : "payment.correctionDecreases",
                  ),
                  originalTerm: originalTerm
                    ? formatDateRange(originalTerm.startsOn, originalTerm.endsOn)
                    : "",
                  targetTerm: targetTerm
                    ? formatDateRange(targetTerm.startsOn, targetTerm.endsOn)
                    : "",
                },
              )}
            </p>
            {shouldShowAllocation && (
              <ul className="mt-2 space-y-1">
                {affectedTerms.map((item) => {
                  const term = terms.find((entry) => entry.termId === item.termId)
                  if (!term || item.allocatedCzk === undefined) {
                    return null
                  }
                  return (
                    <li key={term.termId}>
                      {t("payment.correctionAllocation", {
                        term: termDates(term),
                        amount: formatCzk(item.allocatedCzk),
                        balanceLabel: t(
                          item.owedCzk < 0 ? "payment.overpaid" : "payment.remainingToPay",
                        ),
                        balance: formatCzk(Math.abs(item.owedCzk)),
                      })}
                    </li>
                  )
                })}
              </ul>
            )}
            {lastPreview.result.terms.map((item) => {
              if (!item.newPaymentDueAt) return null
              const term = terms.find((entry) => entry.termId === item.termId)
              return (
                <p
                  key={item.termId}
                  className="mt-2"
                >
                  {terms.length > 1 && term ? `${termDates(term)} · ` : ""}
                  {t("payment.correctionDue", { date: formatDateInAppZone(item.newPaymentDueAt) })}
                </p>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
