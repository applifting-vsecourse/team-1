import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EventOverview } from "@/routes/organizer/_app/events/$eventId/-EventOverview"

import { eventQueryOptions } from "@/features/events/api/events"
import { rememberLastOpenedEvent } from "@/features/events/api/last-opened-event"
import { EventSetup } from "@/features/events/components/EventSetup"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

export const Route = createFileRoute("/organizer/_app/events/$eventId/")({
  component: EventOverviewPage,
})

function EventOverviewPage() {
  const { eventId } = Route.useParams()
  const { t } = useTranslation("eventOverview")
  const { data: event } = useQuery(eventQueryOptions(eventId))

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
        setup={<EventSetup eventId={eventId} />}
      />
    </div>
  )
}
