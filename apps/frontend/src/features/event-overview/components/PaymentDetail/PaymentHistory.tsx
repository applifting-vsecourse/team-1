import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { formatDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termLine, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { Payment, PaymentTerm } from "@/features/event-overview/api/payments"
import { RowActionsMenu } from "@/features/event-overview/components/RowActionsMenu"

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
  onCancel: (payment: Payment, trigger: HTMLElement) => void
  onCorrect: (payment: Payment, trigger: HTMLElement) => void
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
            "flex items-center justify-between gap-3 border-t py-3 first:border-t-0 first:pt-0 last:pb-0",
            payment.cancelledAt && "text-muted-foreground",
          )}
        >
          <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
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
            <RowActionsMenu
              label={t("rowActions", {
                name: [
                  `${t(amountCzk < 0 ? "payment.refundMethod" : "payment.manual")} · ${formatCzk(amountCzk)}`,
                  ...(term ? [termTitle(term)] : []),
                ].join(" · "),
              })}
              actions={[
                {
                  label: t("payment.correctRecord"),
                  onSelect: (trigger) => onCorrect(payment, trigger),
                },
              ]}
              destructive={{
                label: t("payment.cancelRecord"),
                onSelect: (trigger) => onCancel(payment, trigger),
              }}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
