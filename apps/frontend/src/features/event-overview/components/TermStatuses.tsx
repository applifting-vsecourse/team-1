import { useRef } from "react"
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
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange/OrganizerTermChange"
import { TermDialogs } from "@/features/event-overview/components/TermDialogs"
import { TermStatusRow } from "@/features/event-overview/components/TermStatusRow"
import { useTermDialogs } from "@/features/event-overview/hooks/useTermDialogs"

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
  const cardRef = useRef<HTMLDivElement>(null)
  const dialogs = useTermDialogs(cardRef)
  if (isPending) return <LoadingState />
  const paymentTerm = application?.terms.find((term) => term.termId === dialogs.paymentTermId)
  // The editor can hold a refund whose outcome is still uncertain after a failed refresh.
  if (error && !(data && paymentTerm)) {
    // The dialogs leave the page with the rows; kept open, they would come back after the retry.
    if (dialogs.isAnyOpen) dialogs.closeAll()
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
              onSaved={() => dialogs.focus.settle()}
              triggerClassName="w-full sm:w-auto"
            />
            {active.length > 1 ? (
              <Button
                variant="destructive"
                size="lg"
                className={NEGATIVE}
                onClick={(event) => {
                  dialogs.focus.remember(event.currentTarget)
                  dialogs.setWithdrawal({ termId: null })
                }}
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
                  onChangeStatus={(trigger) => dialogs.openStatusChange(term, trigger)}
                  onChangeTerm={(trigger) => dialogs.openTermChange(term, trigger)}
                  onWithdraw={(trigger) => dialogs.openWithdrawal(term, trigger)}
                  onRecordPayment={() => dialogs.setPaymentTermId(term.termId)}
                />
              ))}
            </ul>
          </TooltipProvider>
        </Card>
      </PageSection>
      <TermDialogs
        dialogs={dialogs}
        applicationId={applicationId}
        application={application}
        terms={data}
        activeTerms={active}
        hasPayments={hasPayments}
      />
    </>
  )
}
