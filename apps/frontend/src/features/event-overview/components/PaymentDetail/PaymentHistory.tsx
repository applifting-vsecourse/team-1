import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "@/lib/date"
import { termLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { Payment, PaymentTerm } from "@/features/event-overview/api/payments"

/** One line per term a receipt was split to: type and amount, the term, who recorded it and when. */
export function PaymentHistory({
  label,
  payments,
  terms,
  onCancel,
  onCorrect,
}: {
  label: string
  payments: Payment[]
  terms: PaymentTerm[]
  onCancel: (payment: Payment) => void
  onCorrect: (payment: Payment) => void
}) {
  const { t } = useTranslation("eventOverview")
  const lines = payments.flatMap((payment) =>
    payment.rows.map((row) => ({
      payment,
      amountCzk: row.amountCzk,
      term: terms.find((candidate) => candidate.termId === row.termId),
    })),
  )

  return (
    <ul
      aria-label={label}
      className="flex flex-col"
    >
      {lines.map(({ payment, amountCzk, term }) => (
        <li
          key={`${payment.id}-${term?.termId ?? amountCzk}`}
          className={cn(
            "flex flex-col gap-2 border-t py-3 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between",
            payment.cancelledAt && "text-muted-foreground",
          )}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p>
              {t(amountCzk < 0 ? "payment.refundMethod" : "payment.manual")} ·{" "}
              <MoneyAmount
                amountCzk={amountCzk}
                className={cn(amountCzk < 0 && "text-status-warning")}
              />
              {payment.cancelledAt ? (
                <span className="ml-2 text-sm text-muted-foreground">
                  {t(
                    payments.some((item) => item.correctsReceiptId === payment.id)
                      ? "payment.correctedOriginal"
                      : "payment.cancelledHistory",
                  )}
                </span>
              ) : payment.correctsReceiptId ? (
                <span className="ml-2 text-sm text-muted-foreground">
                  {t("payment.correctionHistory")}
                </span>
              ) : null}
            </p>
            {term ? <p className="text-sm text-muted-foreground">{termLine(term)}</p> : null}
            <p className="text-sm text-muted-foreground">
              {t("payment.recordedBy", {
                name: payment.recordedByName,
                date: formatDateTime(payment.createdAt),
              })}
            </p>
          </div>
          {payment.cancelledAt ? null : (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                onClick={() => onCorrect(payment)}
              >
                {t("payment.correctRecord")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => onCancel(payment)}
              >
                {t("payment.cancelRecord")}
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
