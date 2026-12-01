import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange"

/** Leaving a term is a destructive action: solid red with a visibly darker hover. */
const NEGATIVE = "transition-colors hover:bg-destructive/75"
// Figma (Design system v2): #869 Stav v termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26710 (360 px: 28030-27277)
// Figma (Design system): #244 Stav v termínech · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19799-67758 (mobile: 19799-67905)
// Figma (Design system): #364 Detail přihlášky · pořadí u termínu · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=22642-89925 (360 px: 22642-90090)
// Empty: 19799-67980 / 19799-68116. Existing withdrawal, term change and audit history remain available.
const statusTone = {
  CONFIRMED: "positive",
  WAITLISTED: "waitlist",
  TO_EVALUATE: "neutral",
  CANCELLED: "inactive",
  ARCHIVED: "inactive",
} as const

export function TermStatuses({
  applicationId,
  query: { data, isPending, error, refetch },
  application,
}: {
  applicationId: string
  query: UseQueryResult<TermStatusDetail[]>
  application: PaymentApplication | undefined
}) {
  const { t } = useTranslation("eventOverview")
  const [paymentTermId, setPaymentTermId] = useState<string | null>(null)
  const paymentTerm = application?.terms.find((term) => term.termId === paymentTermId)
  const [change, setChange] = useState<TermStatusDetail | null>(null)
  // US-32: the term the withdrawal dialog opens on; `null` there means the whole application.
  const [withdrawal, setWithdrawal] = useState<{ termId: string | null } | null>(null)
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("termStatus.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  const active = data.filter((term) => term.status !== "CANCELLED" && term.status !== "ARCHIVED")
  return (
    <>
      <Card
        role="region"
        aria-labelledby="term-statuses-title"
        className="gap-0 py-0"
      >
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
          <h2
            id="term-statuses-title"
            className="text-lg font-semibold sm:mr-auto"
          >
            {t(data.length === 0 ? "termStatus.emptyTitle" : "termStatus.title")}
          </h2>
          <OrganizerTermChange
            applicationId={applicationId}
            application={application}
            term={null}
            existingTermIds={data.map((term) => term.termId)}
            triggerClassName="w-full sm:w-auto"
          />
          {active.length > 1 ? (
            <Button
              variant="destructive"
              className={NEGATIVE}
              onClick={() => setWithdrawal({ termId: null })}
            >
              <LogOut aria-hidden />
              {t("withdrawal.triggerWhole")}
            </Button>
          ) : null}
        </div>
        {data.length === 0 ? (
          <p className="px-4 pb-4 sm:px-6">{t("termStatus.emptyDescription")}</p>
        ) : null}
        <ul>
          {data.map((term) => {
            const isCancelled = term.status === "CANCELLED"
            const isActive = !isCancelled && term.status !== "ARCHIVED"
            const isConfirmed = term.status === "CONFIRMED"
            const payment = application?.terms.find((row) => row.termId === term.termId)
            const amounts = {
              occupied: term.occupied,
              capacity: term.capacity,
              price: formatCzk(term.priceCzk),
              paid: formatCzk(payment?.paidCzk ?? 0),
              debt: formatCzk(term.debtCzk),
            }
            return (
              <li
                key={term.termId}
                className="flex flex-col gap-3 border-t p-4 sm:px-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                      <h3 className="font-semibold">{termLine(term)}</h3>
                      <Badge variant={statusTone[term.status]}>
                        {isConfirmed ? (
                          <>
                            <span aria-hidden>{t("termStatus.state.CONFIRMED")}</span>
                            <span className="sr-only">
                              {t(
                                term.owedCzk > 0
                                  ? "termStatus.confirmedWithDebt"
                                  : "termStatus.confirmedPaid",
                              )}
                            </span>
                          </>
                        ) : (
                          t(`termStatus.state.${term.status}`)
                        )}
                      </Badge>
                    </div>
                    {term.status === "WAITLISTED" && term.waitlistPosition !== null ? (
                      <p className="text-sm font-bold">
                        {t("termStatus.waitlistPosition", { position: term.waitlistPosition })}
                      </p>
                    ) : null}
                    <p className="text-sm text-muted-foreground">
                      {t(
                        isCancelled
                          ? payment
                            ? "termStatus.summaryCancelled"
                            : "termStatus.summaryPriceOnly"
                          : isConfirmed
                            ? payment
                              ? "termStatus.summaryWithPaid"
                              : "termStatus.summary"
                            : "termStatus.summaryWithoutPrice",
                        amounts,
                      )}
                    </p>
                  </div>
                  {isCancelled ? (
                    <OrganizerTermChange
                      applicationId={applicationId}
                      application={application}
                      term={term}
                      triggerClassName="w-full sm:w-auto"
                    />
                  ) : null}
                </div>
                {isActive ? (
                  <div className="flex flex-wrap gap-2 empty:hidden">
                    {term.allowedStatuses.some(
                      (status) => !isConfirmed || (status === "WAITLISTED" && term.owedCzk > 0),
                    ) ? (
                      <Button
                        variant="ghost"
                        size="lg"
                        onClick={() => setChange(term)}
                      >
                        {t("termStatus.change")}
                      </Button>
                    ) : null}
                    <OrganizerTermChange
                      applicationId={applicationId}
                      application={application}
                      term={term}
                    />
                    <Button
                      variant="ghost"
                      size="lg"
                      onClick={() => setWithdrawal({ termId: term.termId })}
                    >
                      {t("withdrawal.trigger")}
                    </Button>
                    {isConfirmed && payment?.status === "CONFIRMED" ? (
                      <Button
                        variant="ghost"
                        size="lg"
                        onClick={() => setPaymentTermId(term.termId)}
                      >
                        {t("payment.record")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                {term.history
                  .filter((entry) => entry.kind === "CREATED_BY_ORGANIZER")
                  .map((entry) => (
                    <p
                      key={entry.id}
                      className="text-sm text-muted-foreground"
                    >
                      {t("manual.historyEntry", {
                        date: formatDateTime(entry.changedAt),
                        name: entry.changedByName,
                      })}
                    </p>
                  ))}
              </li>
            )
          })}
        </ul>
      </Card>
      {application && paymentTerm ? (
        <PaymentEditor
          application={application}
          term={paymentTerm}
          onClose={() => setPaymentTermId(null)}
        />
      ) : null}
      {withdrawal ? (
        <OrganizerWithdrawal
          applicationId={applicationId}
          application={application}
          terms={active}
          initialTermId={withdrawal.termId}
          onClose={() => setWithdrawal(null)}
        />
      ) : null}
      {change ? (
        <TermStatusChange
          applicationId={applicationId}
          term={change}
          onClose={() => setChange(null)}
        />
      ) : null}
    </>
  )
}
