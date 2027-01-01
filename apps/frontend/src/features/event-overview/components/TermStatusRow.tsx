import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { termLine, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { termChangeOptionsQueryOptions } from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { termChangeCandidates } from "@/features/event-overview/components/OrganizerTermChange/lib/term-change"
import { RowActionsMenu } from "@/features/event-overview/components/RowActionsMenu"
import { TermStatusDetails } from "@/features/event-overview/components/TermStatusDetails"

const statusTone = {
  CONFIRMED: "positive",
  WAITLISTED: "waitlist",
  TO_EVALUATE: "neutral",
  CANCELLED: "inactive",
  ARCHIVED: "inactive",
} as const

// Figma (Design system v2): #1207 Detail přihlášky · akce v menu ⋯ a tužka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-89464 (360 px: node-id=28384-89759)
export function TermStatusRow({
  term,
  applicationId,
  application,
  hasPayments = true,
  onChangeStatus,
  onChangeTerm,
  onWithdraw,
  onRecordPayment,
}: {
  term: TermStatusDetail
  applicationId: string
  application: PaymentApplication | undefined
  /** The event has the Platby module; without it there is no payment to record. */
  hasPayments?: boolean
  onChangeStatus: (trigger: HTMLElement) => void
  /** Swaps an active term, restores a cancelled one. */
  onChangeTerm: (trigger: HTMLElement) => void
  onWithdraw: (trigger: HTMLElement) => void
  onRecordPayment: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const options = useQuery(termChangeOptionsQueryOptions(applicationId))
  const isCancelled = term.status === "CANCELLED"
  const isActive = !isCancelled && term.status !== "ARCHIVED"
  const isConfirmed = term.status === "CONFIRMED"
  const payment = application?.terms.find((row) => row.termId === term.termId)
  const canRecordPayment = hasPayments && isConfirmed && payment?.status === "CONFIRMED"
  const canChangeStatus =
    isActive &&
    term.allowedStatuses.some(
      (status) => !isConfirmed || (status === "WAITLISTED" && term.owedCzk > 0),
    )
  const canChangeTerm =
    (isActive || isCancelled) && termChangeCandidates(options.data ?? [], term).length > 0
  return (
    <li
      data-term-id={term.termId}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t p-4 first:border-t-0 sm:px-6 md:items-center"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
        <TermStatusDetails
          term={term}
          payment={payment}
          hasPayments={hasPayments}
        />
      </div>
      {/* On a phone the payment button and ⋯ move under the term: beside it they squeeze its name. */}
      <div
        className={cn("flex gap-2 empty:hidden", canRecordPayment && "col-span-2 md:col-span-1")}
      >
        {canRecordPayment ? (
          <Button
            variant="outline"
            size="sm"
            className="max-md:h-control max-md:flex-1"
            onClick={onRecordPayment}
          >
            {t("payment.record")}
          </Button>
        ) : null}
        <RowActionsMenu
          label={t("rowActions", { name: termTitle(term) })}
          actions={[
            ...(canChangeStatus
              ? [{ label: t("termStatus.change"), onSelect: onChangeStatus }]
              : []),
            ...(canChangeTerm
              ? [
                  {
                    label: t(isCancelled ? "termChange.restore.label" : "termChange.trigger"),
                    onSelect: onChangeTerm,
                  },
                ]
              : []),
          ]}
          destructive={
            isActive ? { label: t("withdrawal.trigger"), onSelect: onWithdraw } : undefined
          }
        />
      </div>
    </li>
  )
}
