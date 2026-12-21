import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

import { termStatusesQueryOptions } from "@/features/event-overview/api/termStatus"
import { ApplicationDecisionForm } from "@/features/event-overview/components/ApplicationDecisionDialog/ApplicationDecisionForm"
import {
  APPLICATION_DECISION_COPY,
  canDecide,
  type ApplicationDecisionDialogProps,
} from "@/features/event-overview/components/ApplicationDecisionDialog/lib/application-decision"

// Figma: Potvrzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28079-80365 (360 px: 28079-80745), volba termínů 28079-81003 (360 px: 28079-81198)
// Figma: Nad kapacitu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28202-42302 (360 px: 28202-42755), volba termínů 28233-39504 (360 px: 28233-39890)
// Figma: Náhradníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28247-19478 (360 px: 28247-20005), volba termínů 28247-20330 (360 px: 28247-20822)
// Figma: Zamítnutí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28247-21149 (360 px: 28247-21635), volba termínů 28247-21956 (360 px: 28247-22448)
export function ApplicationDecisionDialog(props: ApplicationDecisionDialogProps) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery({
    ...termStatusesQueryOptions(props.application.id),
    refetchOnMount: "always",
  })
  const title = t(`applicationDecision.${APPLICATION_DECISION_COPY[props.status].title}`, {
    name: `${props.application.firstName} ${props.application.lastName}`,
  })
  const eligible = query.data?.filter((term) => canDecide(term, props.status))

  if (eligible && (query.isFetchedAfterMount || !query.isFetching) && eligible.length > 0) {
    return (
      <ApplicationDecisionForm
        {...props}
        title={title}
        initialTerms={eligible}
      />
    )
  }

  return (
    <Dialog
      open
      onOpenChange={props.onClose}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
      >
        <DialogTitle>{title}</DialogTitle>
        {query.isFetching ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            title={t("termStatus.errorTitle")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t("applicationDecision.noTerms")}</AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  )
}
