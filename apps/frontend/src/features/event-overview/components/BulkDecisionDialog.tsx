import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { decideSelected, type BulkDecision } from "@/features/event-overview/api/bulkDecision"
import {
  BulkActionDialog,
  BulkDetail,
  BulkNames,
} from "@/features/event-overview/components/BulkActionDialog"
import {
  hasUncertainOutcome,
  RefreshAfterWrite,
} from "@/features/event-overview/components/RefreshAfterWrite"

export function BulkDecisionDialog({
  eventId,
  termId,
  decision,
  applications,
  onClose,
  onDone,
}: {
  eventId: string
  termId: string
  decision: BulkDecision
  applications: ListedApplication[]
  onClose: () => void
  onDone: (result: { changed: number; unchanged: number }) => void
}) {
  const { t } = useTranslation("eventOverview")
  const isReject = decision === "REJECT"
  const prefix = isReject ? "reject" : "waitlist"
  const decide = useMutation({
    mutationFn: () =>
      decideSelected(
        eventId,
        termId,
        decision,
        applications.map((application) => application.id),
      ),
    onSuccess: (result) =>
      onDone({ changed: result.changed.length, unchanged: result.unchanged.length }),
  })
  const isUncertain = hasUncertainOutcome(decide.error)
  return (
    <BulkActionDialog
      isFullScreenOnMobile={false}
      title={t(isUncertain ? "bulkDecision.uncertainTitle" : `bulkDecision.${prefix}Title`)}
      isBusy={decide.isPending}
      onClose={onClose}
      submit={
        isUncertain ? (
          <RefreshAfterWrite
            label={t("bulkDecision.refreshList")}
            onRefreshed={onClose}
          />
        ) : (
          <PendingButton
            isPending={decide.isPending}
            variant={isReject ? "destructive" : "default"}
            size="lg"
            className="h-12 md:min-w-40"
            onClick={() => decide.mutate()}
          >
            {t(`bulkDecision.${prefix}Submit`)}
          </PendingButton>
        )
      }
    >
      <>
        <BulkDetail
          label={t("bulk.selected")}
          value={t("bulk.selectedApplications", { count: applications.length })}
        />
        <BulkDetail
          label={t(`bulkDecision.${prefix}Names`)}
          value={
            <BulkNames
              names={applications.map(
                (application) => `${application.firstName} ${application.lastName}`,
              )}
            />
          }
        />
        <p className="text-sm text-muted-foreground">{t(`bulkDecision.${prefix}Scope`)}</p>
      </>
      {isUncertain && <p role="alert">{t("bulkDecision.uncertain")}</p>}
      {decide.error && !isUncertain && (
        <ErrorState
          title={t(`bulkDecision.${prefix}Title`)}
          error={decide.error}
        />
      )}
    </BulkActionDialog>
  )
}
