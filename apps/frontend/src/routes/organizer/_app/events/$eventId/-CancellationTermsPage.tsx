import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { eventQueryOptions } from "@/features/events/api/events"
import { CancellationTermsForm } from "@/features/events/components/CancellationTermsForm/CancellationTermsForm"

export function CancellationTermsPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("overview.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <CancellationTermsForm
      key={event.id}
      event={event}
    />
  )
}
