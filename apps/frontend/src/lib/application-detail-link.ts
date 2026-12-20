import { ROUTES } from "@/app/routes"

/** The list the organizer opened the application from; without it „Back“ leads to the applications. */
export const APPLICATION_ORIGINS = ["payments", "overpayments", "import"] as const
export type ApplicationOrigin = (typeof APPLICATION_ORIGINS)[number]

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
