import { useRef, useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageSection } from "@/components/molecules/PageSection"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEventModules } from "@/lib/event-modules"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange"
import { TermStatusRow } from "@/features/event-overview/components/TermStatusRow"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

/** Leaving a term is a destructive action: solid red with a visibly darker hover. */
const NEGATIVE = "transition-colors hover:bg-destructive/75"
// Figma (Design system v2): Detail přihlášky · Termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
// Existing withdrawal and term change remain available.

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
  const { payments: hasPayments } = useEventModules(application?.eventId ?? "")
  const [paymentTermId, setPaymentTermId] = useState<string | null>(null)
  const paymentTerm = application?.terms.find((term) => term.termId === paymentTermId)
  const [change, setChange] = useState<TermStatusDetail | null>(null)
  // The term the withdrawal dialog opens on; `null` there means the whole application.
  const [withdrawal, setWithdrawal] = useState<{ termId: string | null } | null>(null)
  const [termChange, setTermChange] = useState<TermStatusDetail | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const focus = useReturnFocus(cardRef)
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
  const settleOnTerm = (termId: string | null) =>
    focus.settle(() =>
      cardRef.current?.querySelector<HTMLElement>(
        `[data-term-id="${termId}"] [aria-haspopup="menu"]`,
      ),
    )
  const active = data.filter((term) => term.status !== "CANCELLED" && term.status !== "ARCHIVED")
  return (
    <>
      <PageSection
        id="terms"
        title={t(data.length === 0 ? "termStatus.emptyTitle" : "termStatus.title")}
        actions={
          <div className="flex flex-col gap-2 sm:flex-row">
            <OrganizerTermChange
              applicationId={applicationId}
              application={application}
              term={null}
              existingTermIds={data.map((term) => term.termId)}
              onSaved={() => focus.settle()}
              triggerClassName="w-full sm:w-auto"
            />
            {active.length > 1 ? (
              <Button
                variant="destructive"
                size="lg"
                className={NEGATIVE}
                onClick={() => setWithdrawal({ termId: null })}
              >
                {t("withdrawal.triggerWhole")}
              </Button>
            ) : null}
          </div>
        }
      >
        <Card
          ref={cardRef}
          tabIndex={-1}
          className="gap-0 overflow-hidden py-0"
        >
          {data.length === 0 ? (
            <p className="p-4 sm:px-6">{t("termStatus.emptyDescription")}</p>
          ) : null}
          <TooltipProvider>
            <ul>
              {data.map((term) => (
                <TermStatusRow
                  key={term.termId}
                  term={term}
                  applicationId={applicationId}
                  application={application}
                  hasPayments={hasPayments}
                  onChangeStatus={(trigger) => {
                    focus.remember(trigger)
                    setChange(term)
                  }}
                  onChangeTerm={(trigger) => {
                    focus.remember(trigger)
                    setTermChange(term)
                  }}
                  onWithdraw={(trigger) => {
                    focus.remember(trigger)
                    setWithdrawal({ termId: term.termId })
                  }}
                  onRecordPayment={() => setPaymentTermId(term.termId)}
                />
              ))}
            </ul>
          </TooltipProvider>
        </Card>
      </PageSection>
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
          onSaved={() => settleOnTerm(withdrawal.termId)}
          onClose={() => {
            setWithdrawal(null)
            focus.restore()
          }}
        />
      ) : null}
      {change ? (
        <TermStatusChange
          applicationId={applicationId}
          term={change}
          hasPayments={hasPayments}
          onClose={() => {
            setChange(null)
            focus.restore()
          }}
        />
      ) : null}
      {termChange ? (
        <OrganizerTermChange
          applicationId={applicationId}
          application={application}
          term={termChange}
          onSaved={() => settleOnTerm(termChange.termId)}
          onClose={() => {
            setTermChange(null)
            focus.restore()
          }}
        />
      ) : null}
    </>
  )
}
