import { useTranslation } from "react-i18next"

import { formatDate } from "@/lib/date"
import { formatCurrencyAmount } from "@/lib/money"

import type { PaymentBankCandidate } from "@/features/event-overview/api/payments"

export function PaymentBankMatchDetails({ candidate }: { candidate: PaymentBankCandidate }) {
  const { t } = useTranslation("eventOverview")
  const payer = [candidate.counterpartyName, candidate.message].filter(Boolean).join(" · ")
  return (
    <span className="grid gap-1">
      <span className="font-semibold tabular-nums">
        {formatCurrencyAmount(candidate.amountCents / 100, "CZK")} ·{" "}
        {formatDate(candidate.bookedOn)}
      </span>
      {payer && <span className="text-sm text-muted-foreground">{payer}</span>}
      <span className="text-sm text-muted-foreground">
        {t("payment.bankMatch.details", {
          variableSymbol: candidate.isSummary
            ? t("payment.bankMatch.summarySymbol", { variableSymbol: candidate.variableSymbol })
            : candidate.variableSymbol,
          difference: formatCurrencyAmount(Math.abs(candidate.differenceCents) / 100, "CZK"),
        })}
      </span>
    </span>
  )
}
