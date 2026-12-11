import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { EventOverview } from "@/features/event-overview/components/EventOverview"
import { eventQueryOptions } from "@/features/events/api/events"
import { rememberLastOpenedEvent } from "@/features/events/api/last-opened-event"
import { EventSetup } from "@/features/events/components/EventSetup"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

export const Route = createFileRoute("/organizer/_app/events/$eventId/")({
  component: EventOverviewPage,
})

// While the event still needs setup before its link can be shared, the setup steps come first
// (product manager's decision); otherwise they stay below the overview.
function EventOverviewPage() {
  const { eventId } = Route.useParams()
  const { t } = useTranslation("eventOverview")
  const { data: event } = useQuery(eventQueryOptions(eventId))
  const isSetupPending = event !== undefined && !event.applicationsOpen

  // Opening the overview makes this the event login lands on next time.
  useEffect(() => {
    rememberLastOpenedEvent(eventId).catch(() => undefined)
  }, [eventId])

  return (
    <div className="flex flex-col gap-8">
      <Seo title={t("overview.title")} />
      <EventOverview
        eventId={eventId}
        isSetupIncomplete={event !== undefined && isEventSetupIncomplete(event)}
        setup={isSetupPending ? <EventSetup eventId={eventId} /> : undefined}
      />
      {isSetupPending ? null : <EventSetup eventId={eventId} />}
    </div>
  )
}
