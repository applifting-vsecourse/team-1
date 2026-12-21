import { useLocation } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

/** The list the organizer opened the application from; without it „Back“ leads to the applications. */
export const APPLICATION_ORIGINS = [
  "payments",
  "overpayments",
  "import",
  "applications",
  "substitutes",
  "requests",
  "rooms",
  "meals",
  "transport",
] as const
export type ApplicationOrigin = (typeof APPLICATION_ORIGINS)[number]

export type ApplicationReturnSearch = {
  from?: ApplicationOrigin
  listSearch?: string
  transportId?: string
}

/** Link props of a payment list row: the application's detail, on its Payments section. */
export const applicationPaymentsLink = (
  eventId: string,
  applicationId: string,
  from: ApplicationOrigin,
) => ({
  to: ROUTES.organizer.application,
  params: { eventId, applicationId },
  search: { from },
  hash: "payments",
})

type ListOrigin = Exclude<ApplicationOrigin, "payments" | "overpayments" | "import">
type ListSection = "terms" | "meals"

export function useApplicationListLink(
  eventId: string,
  from: ListOrigin,
  hash?: ListSection,
  transportId?: string,
) {
  const listSearch = useLocation({ select: (location) => location.searchStr })
  return (applicationId: string) => ({
    to: ROUTES.organizer.application,
    params: { eventId, applicationId },
    search: { from, listSearch: listSearch || undefined, transportId },
    hash,
  })
}
