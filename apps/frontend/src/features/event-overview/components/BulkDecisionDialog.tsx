import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { decideSelected } from "@/features/event-overview/api/bulkDecision"
import {
  BulkActionDialog,
  BulkDetail,
  BulkNames,
} from "@/features/event-overview/components/BulkActionDialog"
import {
  hasUncertainOutcome,
  RefreshAfterWrite,
} from "@/features/event-overview/components/RefreshAfterWrite"

// Figma (Design system): US-108 Přihlášky · Dialog: Potvrdit zamítnutí · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=15823-6743 (mobile 15823-6805)
export function BulkDecisionDialog({
  eventId,
  termId,
  applications,
  onClose,
  onDone,
}: {
  eventId: string
  termId: string
  applications: ListedApplication[]
  onClose: () => void
  onDone: (result: { changed: number; unchanged: number }) => void
}) {
  const { t } = useTranslation("eventOverview")
  const decide = useMutation({
    mutationFn: () =>
      decideSelected(
        eventId,
        termId,
        "REJECT",
        applications.map((application) => application.id),
      ),
    onSuccess: (result) =>
      onDone({ changed: result.changed.length, unchanged: result.unchanged.length }),
  })
  const isUncertain = hasUncertainOutcome(decide.error)
  return (
    <BulkActionDialog
      isFullScreenOnMobile={false}
      title={t(isUncertain ? "bulkDecision.uncertainTitle" : "bulkDecision.rejectTitle")}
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
            variant="destructive"
            size="lg"
            className="h-12 md:min-w-40"
            onClick={() => decide.mutate()}
          >
            {t("bulkDecision.rejectSubmit")}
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
          label={t("bulkDecision.rejectNames")}
          value={
            <BulkNames
              names={applications.map(
                (application) => `${application.firstName} ${application.lastName}`,
              )}
            />
          }
        />
        <p className="text-sm text-muted-foreground">{t("bulkDecision.rejectScope")}</p>
      </>
      {isUncertain && <p role="alert">{t("bulkDecision.uncertain")}</p>}
      {decide.error && !isUncertain && (
        <ErrorState
          title={t("bulkDecision.rejectTitle")}
          error={decide.error}
        />
      )}
    </BulkActionDialog>
  )
}
