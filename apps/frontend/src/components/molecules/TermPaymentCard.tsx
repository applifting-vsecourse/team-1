import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { TermPaymentDetail } from "@/components/molecules/TermPaymentDetail"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { paymentStatusBadge } from "@/lib/payment-status-badge"

// Importers outside this folder still take the list of cards from here.
export { TermPaymentCards } from "@/components/molecules/TermPaymentCards"

export type TermPaymentStatus =
  | "NOTHING_DUE"
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERPAID"
  | "WAITLISTED"
  | "TO_EVALUATE"
  | "CANCELLED"

export type TermPaymentCardProps = {
  /** The term: its dates, with the name when it has one. */
  title: string
  /** Show a non-payment status on its own line, as in the participant view. */
  isStatusSeparate?: boolean
  status: TermPaymentStatus
  dueCzk: number
  paidCzk: number
  /** Due minus paid; negative is an overpayment of this term. */
  owedCzk: number
  bankAccount: string
  variableSymbol: string
  /** When the debt falls due (ISO datetime); shown next to what is owed. */
  paymentDeadline?: string | null
  /** The payment QR of the debt, shown under the payment details. */
  qr?: ReactNode
  /** A line under the payment details, e.g. what to do with an overpayment. */
  note?: ReactNode
  /** Whether the participant initially sees this term's payment details. */
  isInitiallyOpen?: boolean
  /** What the viewer can do with the term, e.g. the organizer's "record a payment". */
  action?: ReactNode
}

/**
 * The payment of one term: what is due, what is paid and what is left, with the account and the
 * variable symbol of the term. A paid term is a collapsed card (date and badge) that opens
 * to the detail; a waitlisted one only says nothing is paid yet.
 */
// Figma (Design system v2): Karta termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=19446-14022
export function TermPaymentCard({
  title,
  isStatusSeparate = false,
  status,
  dueCzk,
  paidCzk,
  owedCzk,
  bankAccount,
  variableSymbol,
  paymentDeadline,
  isInitiallyOpen = false,
  qr,
  note,
  action,
}: TermPaymentCardProps) {
  const { t } = useTranslation("common")

  if (status === "WAITLISTED" || status === "TO_EVALUATE" || status === "CANCELLED") {
    return (
      <Card className="gap-3 p-4 shadow-none">
        <h3 className="flex min-h-control items-center text-xl/7 font-bold">
          {title}
          {isStatusSeparate ? null : <> · {t(`termPayment.status.${status}`)}</>}
        </h3>
        {isStatusSeparate ? <p className="text-sm">{t(`termPayment.status.${status}`)}</p> : null}
        <p className={isStatusSeparate ? "text-sm" : "text-sm text-muted-foreground"}>
          {status === "WAITLISTED" && !isStatusSeparate
            ? t("termPayment.waitlistedNote")
            : t(`termPayment.note.${status}`)}
        </p>
      </Card>
    )
  }

  const statusBadge = (
    <Badge variant={paymentStatusBadge[status]}>{t(`termPayment.status.${status}`)}</Badge>
  )
  const heading = (
    <span className="flex min-h-control flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-xl/7 font-bold">
        {title}
        {/* The accessible name reads "12.–18. 7. 2027, Paid". */}
        <span className="sr-only">{", "}</span>
      </span>
      {statusBadge}
    </span>
  )
  const detail = (
    <TermPaymentDetail
      status={status}
      dueCzk={dueCzk}
      paidCzk={paidCzk}
      owedCzk={owedCzk}
      bankAccount={bankAccount}
      variableSymbol={variableSymbol}
      paymentDeadline={paymentDeadline}
      qr={qr}
      note={note}
    />
  )

  // A paid term, or one with a payment QR, starts collapsed so the cards of a list read alike.
  if (status === "PAID" || qr !== undefined) {
    return (
      <Card className="gap-0 p-4 shadow-none">
        <Accordion
          type="single"
          defaultValue={isInitiallyOpen ? "detail" : undefined}
          collapsible
        >
          <AccordionItem
            value="detail"
            className="border-b-0"
          >
            <AccordionTrigger className="min-h-control items-center gap-3 rounded-md px-2 py-0 hover:bg-action-subtle hover:no-underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg]:size-5 [&>svg]:translate-y-0">
              {heading}
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4 pt-4 pb-0">
              {detail}
              {action}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>
    )
  }

  return (
    <Card className="gap-3 p-4 shadow-none">
      <h3>{heading}</h3>
      {detail}
      {action}
    </Card>
  )
}
