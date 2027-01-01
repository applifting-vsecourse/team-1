import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import type { TransportRole } from "@/features/transport/api/transport"

/** Closes the dialog: back to the application it lies above, with the focus on its trigger. */
export function useCloseTransportChoice({
  applicationId,
  writer,
  eventId,
  returnSearch,
  termHash,
}: {
  applicationId: string
  writer: TransportRole
  eventId?: string
  returnSearch: ApplicationReturnSearch
  termHash: string
}) {
  const navigate = useNavigate()

  return async () => {
    // Back to the application the dialog lies above, without moving the page.
    const back = { replace: true, resetScroll: false } as const
    if (writer === "organizer") {
      await navigate({
        to: ROUTES.organizer.application,
        params: { eventId: eventId ?? "", applicationId },
        search: returnSearch,
        ...back,
      })
    } else {
      await navigate({ to: ROUTES.participant.application, params: { applicationId }, ...back })
    }
    // The trigger is a link on the previous route, so Radix cannot restore focus to it.
    requestAnimationFrame(() => {
      const href = ROUTES[writer].applicationTransport
        .replace("$eventId", encodeURIComponent(eventId ?? ""))
        .replace("$applicationId", encodeURIComponent(applicationId))
      Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
        .find((link) => link.pathname === href && (!termHash || link.hash === termHash))
        ?.focus()
    })
  }
}
