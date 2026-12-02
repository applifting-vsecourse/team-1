import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"
import { cn } from "@/lib/utils"

export type TermPaymentStatus =
  | "NOTHING_DUE"
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERPAID"
  | "WAITLISTED"
  | "TO_EVALUATE"
  | "CANCELLED"

type TermPaymentCardProps = {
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
  /** The payment QR of the debt (US-41), shown under the payment details. */
  qr?: ReactNode
  /** A line under the payment details, e.g. what to do with an overpayment. */
  note?: ReactNode
  /** Whether the participant initially sees this term's payment details. */
  isInitiallyOpen?: boolean
  /** What the viewer can do with the term, e.g. the organizer's "record a payment". */
  action?: ReactNode
}

const badgeVariant = {
  NOTHING_DUE: "secondary",
  UNPAID: "critical",
  PARTIALLY_PAID: "attention",
  PAID: "success",
  OVERPAID: "warning",
} as const

/**
 * The payment of one term: what is due, what is paid and what is left, with the account and the
 * variable symbol of the term (US-110). A paid term is a collapsed card (date and badge) that opens
 * to the detail; a waitlisted one only says nothing is paid yet.
 */
// Figma (Design system): #311 Moje přihláška · Čekající termíny · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19799-15589 (360 px: node-id=19799-15705)
// Figma (Design system): #311 Moje přihláška · Adam Dvořák · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19799-15345 (360 px: node-id=19799-15493)
// Figma (Design system): #311 Moje přihláška · Zaplaceno a termín zdarma · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19799-15771 (360 px: node-id=19799-15884)
// Figma (Design system): #311 Moje přihláška · Přeplatek a dluh · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19799-15947 (360 px: node-id=19799-16073)
// Figma (Design system v2): Karta termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=19446-14022
// Figma (Design system): Detail přihlášky · Platby · Dluh 500 + 700 Kč · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15845-628 (360 px: node-id=15845-736)
// Figma (Design system): Detail přihlášky · Platby · Oba termíny zaplacené #203 · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19446-22050 (360 px: node-id=19446-22404)
// Figma (Design system): Detail přihlášky · Platby · Jeden termín rozbalený #203 · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19446-22213 (360 px: node-id=19446-22517)
// Figma (Design system): Detail přihlášky · Platby · Náhradník v jednom termínu · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19448-8297 (360 px: node-id=19448-8571)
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

  // The participant's cards (with a payment QR, US-41) stack label over value; the organizer's keep the rows.
  const isStacked = qr !== undefined
  const statusBadge = (
    <Badge variant={badgeVariant[status]}>{t(`termPayment.status.${status}`)}</Badge>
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
    <>
      <dl className="flex flex-col gap-2 text-sm">
        <Row label={t("termPayment.due")}>
          <MoneyAmount amountCzk={dueCzk} />
        </Row>
        <Row label={t("termPayment.paid")}>
          <MoneyAmount amountCzk={paidCzk} />
        </Row>
        <Row
          label={t(owedCzk < 0 ? "termPayment.overpaid" : "termPayment.owed")}
          isLarge
        >
          <MoneyAmount amountCzk={Math.abs(owedCzk)} />
        </Row>
      </dl>
      {status === "UNPAID" || status === "PARTIALLY_PAID" || status === "PAID" ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">{t("termPayment.paymentDetails")}</h4>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <dl
              className={cn(
                "flex flex-col text-sm sm:min-w-0 sm:flex-1",
                isStacked ? "gap-3" : "gap-2",
              )}
            >
              {owedCzk > 0 ? (
                <CopyRow
                  isStacked={isStacked}
                  label={t("termPayment.owed")}
                  value={String(owedCzk)}
                  copyLabel={t("clipboard.copyAmount")}
                >
                  <MoneyAmount amountCzk={owedCzk} />
                </CopyRow>
              ) : null}
              <CopyRow
                isStacked={isStacked}
                label={t("termPayment.account")}
                value={bankAccount}
                copyLabel={t("clipboard.copyAccount")}
              >
                <span className="break-all">{bankAccount}</span>
              </CopyRow>
              <CopyRow
                isStacked={isStacked}
                label={t("termPayment.variableSymbol")}
                value={variableSymbol}
                copyLabel={t("clipboard.copyVariableSymbol")}
              >
                <span className="break-all">{variableSymbol}</span>
              </CopyRow>
              {owedCzk > 0 && paymentDeadline ? (
                <div
                  className={
                    isStacked ? "flex flex-col" : "flex items-center justify-between gap-4 py-2"
                  }
                >
                  <dt className="text-muted-foreground">{t("termPayment.deadline")}</dt>
                  <dd className="text-base">{formatDate(paymentDeadline)}</dd>
                </div>
              ) : null}
            </dl>
            {owedCzk > 0 && qr ? <div className="flex shrink-0 justify-center">{qr}</div> : null}
          </div>
        </div>
      ) : null}
      {note}
    </>
  )

  // A paid term, or one with a payment QR (US-41), starts collapsed so the cards of a list read alike.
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

/** The cards of one application, side by side on a desktop and one under another on a phone. */
export function TermPaymentCards({
  children,
  isSingleColumn = false,
  headingLevel: Heading = "h2",
}: {
  children: ReactNode
  isSingleColumn?: boolean
  /** Level of the hidden list heading; `h3` when the cards sit under a section heading. */
  headingLevel?: "h2" | "h3"
}) {
  const { t } = useTranslation("common")

  return (
    <section className="flex flex-col gap-4">
      <Heading className="sr-only">{t("termPayment.listTitle")}</Heading>
      <div className={cn("grid items-start gap-3", !isSingleColumn && "md:grid-cols-2")}>
        {children}
      </div>
    </section>
  )
}

function Row({
  label,
  isLarge = false,
  children,
}: {
  label: string
  isLarge?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={isLarge ? "text-base" : undefined}>{children}</dd>
    </div>
  )
}

/** A payment detail with its copy button; stacked: the label, and under it the value with the button. */
function CopyRow({
  label,
  value,
  copyLabel,
  isStacked,
  children,
}: {
  label: string
  value: string
  copyLabel: string
  isStacked: boolean
  children: ReactNode
}) {
  if (isStacked) {
    return (
      <div className="flex flex-col">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 items-center justify-between gap-2 text-base">
          <span className="min-w-0">{children}</span>
          <CopyButton
            value={value}
            label={copyLabel}
          />
        </dd>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-3">
        {children}
        <CopyButton
          value={value}
          label={copyLabel}
        />
      </dd>
    </div>
  )
}
