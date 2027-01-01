import { Banknote, ListChecks, LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange/OrganizerTermChange"
import { TermActionButton } from "@/features/event-overview/components/TermActionButton"
import { TermStatusDetails } from "@/features/event-overview/components/TermStatusDetails"

const statusTone = {
  CONFIRMED: "positive",
  WAITLISTED: "waitlist",
  TO_EVALUATE: "neutral",
  CANCELLED: "inactive",
  ARCHIVED: "inactive",
} as const

export function TermStatusRow({
  term,
  applicationId,
  application,
  hasPayments = true,
  onChangeStatus,
  onWithdraw,
  onRecordPayment,
}: {
  term: TermStatusDetail
  applicationId: string
  application: PaymentApplication | undefined
  /** The event has the Platby module; without it there is no payment to record. */
  hasPayments?: boolean
  onChangeStatus: () => void
  onWithdraw: () => void
  onRecordPayment: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const isCancelled = term.status === "CANCELLED"
  const isActive = !isCancelled && term.status !== "ARCHIVED"
  const isConfirmed = term.status === "CONFIRMED"
  const payment = application?.terms.find((row) => row.termId === term.termId)
  return (
    <li className="flex flex-col gap-3 border-t p-4 first:border-t-0 sm:px-6">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <h3 className="font-semibold wrap-anywhere">{termLine(term)}</h3>
          <Badge variant={statusTone[term.status]}>
            <span aria-hidden={(isConfirmed && hasPayments) || undefined}>
              {t(`termStatus.state.${term.status}`)}
            </span>
            {isConfirmed && hasPayments ? (
              <span className="sr-only">
                {t(term.owedCzk > 0 ? "termStatus.confirmedWithDebt" : "termStatus.confirmedPaid")}
              </span>
            ) : null}
          </Badge>
        </div>
        <div className="flex shrink-0 gap-2 empty:hidden">
          {isActive &&
          term.allowedStatuses.some(
            (status) => !isConfirmed || (status === "WAITLISTED" && term.owedCzk > 0),
          ) ? (
            <TermActionButton
              label={t("termStatus.change")}
              onClick={onChangeStatus}
            >
              <ListChecks aria-hidden />
            </TermActionButton>
          ) : null}
          {isActive || isCancelled ? (
            <OrganizerTermChange
              applicationId={applicationId}
              application={application}
              term={term}
              isIconTrigger
            />
          ) : null}
          {isActive ? (
            <TermActionButton
              label={t("withdrawal.trigger")}
              onClick={onWithdraw}
            >
              <LogOut aria-hidden />
            </TermActionButton>
          ) : null}
          {hasPayments && isConfirmed && payment?.status === "CONFIRMED" ? (
            <TermActionButton
              label={t("payment.record")}
              onClick={onRecordPayment}
            >
              <Banknote aria-hidden />
            </TermActionButton>
          ) : null}
        </div>
      </div>
      <TermStatusDetails
        term={term}
        payment={payment}
        hasPayments={hasPayments}
      />
    </li>
  )
}
