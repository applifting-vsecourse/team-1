import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { TooltipProvider } from "@/components/ui/tooltip"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange"
import { TermStatusRow } from "@/features/event-overview/components/TermStatusRow"

/** Leaving a term is a destructive action: solid red with a visibly darker hover. */
const NEGATIVE = "transition-colors hover:bg-destructive/75"
// Figma (Design system v2): #869 Stav v termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26710 (360 px: 28030-27277)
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
            {data.map((term) => (
              <TermStatusRow
                key={term.termId}
                term={term}
                applicationId={applicationId}
                application={application}
                onChangeStatus={() => setChange(term)}
                onWithdraw={() => setWithdrawal({ termId: term.termId })}
                onRecordPayment={() => setPaymentTermId(term.termId)}
              />
            ))}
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
