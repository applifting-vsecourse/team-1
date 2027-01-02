import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { cn } from "@/lib/utils"

import type { PaymentLine } from "@/features/event-overview/components/PaymentHistoryLog/lib/payment-lines"

/** A payment or a refund with its amount, and what happened to the record since. */
export function PaymentLineTitle({ line: { amountCzk, mark } }: { line: PaymentLine }) {
  const { t } = useTranslation("eventOverview")
  return (
    <>
      {t(amountCzk < 0 ? "payment.refundMethod" : "payment.manual")} ·{" "}
      <MoneyAmount
        amountCzk={amountCzk}
        className={cn(amountCzk < 0 && "text-status-warning")}
      />
      {mark ? (
        <span className="ml-2 text-sm font-normal text-muted-foreground">{t(mark)}</span>
      ) : null}
    </>
  )
}
