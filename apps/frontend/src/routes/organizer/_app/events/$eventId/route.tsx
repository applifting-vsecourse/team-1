import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { ErrorPage } from "@/components/pages/ErrorPage"
import { HTTPError } from "@/lib/api-client"
import { ForbiddenError } from "@/lib/errors"
import { moduleOfEventPath } from "@/lib/event-modules"

import { eventQueryOptions } from "@/features/events/api/events"
import { EventHeader } from "@/features/events/components/EventHeader"
import { useMarkEventSectionRead } from "@/features/events/hooks/useMarkEventSectionRead"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

const SETUP_ROUTES = [
  ROUTES.organizer.event,
  ROUTES.organizer.eventTerms,
  ROUTES.organizer.eventRooms,
  ROUTES.organizer.eventSettings,
]
export const Route = createFileRoute("/organizer/_app/events/$eventId")({
  // Another organization's event is the 403 page, not a failed section:
  // the ForbiddenError is rethrown to the organizer area, which shows it in place
  // of the whole area (S16). Other errors are left to the sections, which show
  // them with a retry.
  beforeLoad: async ({ context, params, location }) => {
    const event = await context.queryClient
      .ensureQueryData(eventQueryOptions(params.eventId))
      .catch((error: unknown) => {
        if (error instanceof HTTPError && error.response.status === 403) throw new ForbiddenError()
      })
    if (!event) return

    // A page of a switched-off module is not there: back to the overview (the API refuses it too).
    const module = moduleOfEventPath(location.pathname)
    if (module && !event.modules[module]) {
      throw redirect({ to: ROUTES.organizer.event, params, replace: true })
    }
    if (!isEventSetupIncomplete(event)) return

    // The setup links open the same screens as the locked tabs.
    const path = location.pathname.replace(/\/$/, "")
    const eventId = encodeURIComponent(params.eventId)
    if (!SETUP_ROUTES.some((route) => route.replace("$eventId", eventId) === path)) {
      throw redirect({ to: ROUTES.organizer.event, params, replace: true })
    }
  },
  errorComponent: ({ error }) => {
    if (error instanceof ForbiddenError) throw error
    return <ErrorPage error={error} />
  },
  component: EventLayout,
})

function EventLayout() {
  const { eventId } = Route.useParams()
  useMarkEventSectionRead(eventId)

  return (
    // `contents` keeps the shell's spacing; the group lets the header hide its back link when the
    // sub-page has its own (one way back per screen).
    <div className="group/event contents">
      <EventHeader eventId={eventId} />
      <Outlet />
    </div>
  )
}
