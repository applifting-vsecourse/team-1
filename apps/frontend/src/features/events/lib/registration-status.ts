import type { OrganizerEvent } from "@/features/events/api/events"

export type RegistrationStatusFields = Pick<
  OrganizerEvent,
  "applicationsOpen" | "allTermsStarted" | "registrationLaunchedAt" | "registrationPaused"
>

export function getRegistrationStatus(
  event: RegistrationStatusFields,
): "open" | "inactive" | "paused" | "closed" {
  if (event.registrationLaunchedAt && event.allTermsStarted) return "closed"
  if (event.registrationPaused) return "paused"
  return event.applicationsOpen ? "open" : "inactive"
}
