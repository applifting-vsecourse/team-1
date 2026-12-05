import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { useSession } from "@/features/auth/hooks/useSession"
import { ManualApplicationPage } from "@/features/event-overview/components/ManualApplicationPage"
import { termsQueryOptions } from "@/features/events/api/terms"

export const Route = createFileRoute("/organizer/_app/events/$eventId/applications_/new")({
  component: NewApplicationRoute,
})

function NewApplicationRoute() {
  const { eventId } = Route.useParams()
  const { t } = useTranslation("eventOverview")
  const terms = useQuery(termsQueryOptions(eventId))
  const { user } = useSession()
  if (terms.isPending) return <LoadingState />
  if (terms.isError) {
    return (
      <ErrorState
        title={t("manual.title")}
        error={terms.error}
        onRetry={() => void terms.refetch()}
      />
    )
  }
  return (
    <ManualApplicationPage
      eventId={eventId}
      terms={terms.data.filter((term) => term.cancelledAt === null)}
      organizerName={user?.name ?? ""}
    />
  )
}
