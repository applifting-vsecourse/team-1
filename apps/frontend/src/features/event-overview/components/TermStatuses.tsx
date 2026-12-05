import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Banknote, ListChecks, LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { TooltipProvider } from "@/components/ui/tooltip"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"
import { TermActionButton } from "@/features/event-overview/components/TermActionButton"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange"

/** Leaving a term is a destructive action: solid red with a visibly darker hover. */
const NEGATIVE = "transition-colors hover:bg-destructive/75"
// Figma (Design system v2): #869 Stav v termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26710 (360 px: 28030-27277)
// Existing withdrawal and term change remain available.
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
  // The term the withdrawal dialog opens on; `null` there means the whole application.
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
        <TooltipProvider>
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
                  <div className="flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <h3 className="font-semibold wrap-anywhere">{termLine(term)}</h3>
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
                    <div className="flex shrink-0 gap-2 empty:hidden">
                      {isActive &&
                      term.allowedStatuses.some(
                        (status) => !isConfirmed || (status === "WAITLISTED" && term.owedCzk > 0),
                      ) ? (
                        <TermActionButton
                          label={t("termStatus.change")}
                          onClick={() => setChange(term)}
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
                          onClick={() => setWithdrawal({ termId: term.termId })}
                        >
                          <LogOut aria-hidden />
                        </TermActionButton>
                      ) : null}
                      {isConfirmed && payment?.status === "CONFIRMED" ? (
                        <TermActionButton
                          label={t("payment.record")}
                          onClick={() => setPaymentTermId(term.termId)}
                        >
                          <Banknote aria-hidden />
                        </TermActionButton>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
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
                </li>
              )
            })}
          </ul>
        </TooltipProvider>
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
